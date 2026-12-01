import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Backported from T3 Code (MIT), pingdotgg/t3code#42119, ProjectionMaintenance.ts.
// The source lives inside the packaged Effect layer and uses the bundle's existing aliases.
function* threadContentSource() {
// Bounds how long one purge statement holds the writer: on a real database a 500-row batch of
// turn items took about 400 ms, index and count-trigger work included.
const PURGE_BATCH_SIZE = 50;
// Titles default to the first message, so a tombstone cannot keep the real one.
const DELETED_THREAD_TITLE = "Deleted thread";
const DELETED_THREAD_DISK_CLEANUP = "t3-win7-deleted-thread-disk-cleanup-v1";

// Every thread_id table that holds conversation text. The thread row stays as the tombstone, and
// the metadata that storage cleanup and usage history still read (checkpoints, provider sessions,
// provider turns, run attempts, context transfers) stays with it.
const DELETED_THREAD_CONTENT_TABLES = [
  "orchestration_v2_turn_item_positions",
  "orchestration_v2_projection_turn_items",
  "orchestration_v2_projection_messages",
  "orchestration_v2_projection_nodes",
  "orchestration_v2_projection_runs",
  "orchestration_v2_projection_subagents",
  "orchestration_v2_projection_context_handoffs",
  "orchestration_v2_projection_runtime_requests",
  "orchestration_v2_projection_plans",
  "mcp_app_model_context",
  // A legacy thread's transcript source; deleting it means the importer has nothing to restore.
  "projection_thread_messages",
];
	// A run fork shows its source's history without copying it, through any chain of forks, and a
	// pending merge-back still reads its source. Such a deleted thread keeps its content until
	// every live thread that shows it is deleted too.
	const purgeableThreads = (deletedThreadId) =>
	  sql`
	  WITH RECURSIVE shown(thread_id) AS (
	    SELECT thread_id FROM orchestration_v2_projection_threads WHERE deleted_at IS NULL
	    UNION
	    SELECT transfer.source_thread_id
	    FROM orchestration_v2_projection_context_transfers AS transfer
	    JOIN orchestration_v2_projection_threads AS target
	      ON target.thread_id = transfer.target_thread_id
	    WHERE transfer.type = 'merge_back' AND transfer.status = 'pending'
	      AND target.deleted_at IS NULL
	    UNION
	    SELECT json_extract(fork.payload_json, '$.forkedFrom.threadId')
	    FROM shown
	    JOIN orchestration_v2_projection_threads AS fork ON fork.thread_id = shown.thread_id
	    WHERE json_extract(fork.payload_json, '$.forkedFrom.type') = 'run'
	  ),
	  candidate(thread_id) AS (${
	    deletedThreadId === undefined
	      ? sql`SELECT thread_id FROM orchestration_v2_projection_threads WHERE deleted_at IS NOT NULL`
	      : // Deleting a fork can release the deleted sources it was the last to show.
	        sql`
	          SELECT ${deletedThreadId}
	          UNION
	          SELECT json_extract(fork.payload_json, '$.forkedFrom.threadId')
	          FROM candidate
	          JOIN orchestration_v2_projection_threads AS fork
	            ON fork.thread_id = candidate.thread_id
	          WHERE json_extract(fork.payload_json, '$.forkedFrom.type') = 'run'
	        `
	  })
	  SELECT thread.thread_id
	  FROM candidate
	  JOIN orchestration_v2_projection_threads AS thread ON thread.thread_id = candidate.thread_id
	  WHERE thread.deleted_at IS NOT NULL
	    AND thread.thread_id NOT IN (SELECT thread_id FROM shown WHERE thread_id IS NOT NULL)
	    -- Earlier effects still read the thread; a later purge or sweep takes it.
	    AND NOT EXISTS (
	      SELECT 1 FROM orchestration_v2_effect_outbox AS effect
	      WHERE effect.thread_id = thread.thread_id
	        AND effect.status IN ('pending', 'running')
	        -- Title generation has its own lane and needs nothing the purge removes.
	        AND effect.effect_type NOT IN ('thread-content.purge', 'thread-title.generate')
	    )
	    -- A live parent settles its delegated task from this child's runs.
	    AND NOT EXISTS (
	      SELECT 1 FROM orchestration_v2_projection_subagents AS task
	      JOIN orchestration_v2_projection_threads AS parent ON parent.thread_id = task.thread_id
	      WHERE task.child_thread_id = thread.thread_id
	        AND task.status IN ('idle', 'pending', 'running', 'waiting')
	        AND parent.deleted_at IS NULL
	    )
	    -- The delete's own purge always runs; the sweep only takes threads with something left.
	    AND ${
	      deletedThreadId !== undefined
	        ? sql`1 = 1`
	        : sql.or([
	            sql`thread.title <> ${DELETED_THREAD_TITLE}`,
	            // A thread renamed to the placeholder still has its first title in thread.created.
	            sql`EXISTS (
	        SELECT 1 FROM orchestration_events
	          INDEXED BY idx_orchestration_events_agent_stream_sequence
	        WHERE application_event_version = 2
	          AND aggregate_kind = 'thread'
	          AND stream_id = thread.thread_id
	          AND event_type IN ('thread.created', 'thread.deleted')
	          AND json_extract(payload_json, '$.title') IS NOT ${DELETED_THREAD_TITLE}
	      )`,
	            sql`json_type(thread.payload_json, '$.guestShare') IS NOT NULL`,
	            // An interrupted pass leaves events the purge does not keep.
	            sql`EXISTS (
	              SELECT 1 FROM orchestration_events
	                INDEXED BY idx_orchestration_events_agent_stream_sequence
	              WHERE application_event_version = 2
	                AND aggregate_kind = 'thread'
	                AND stream_id = thread.thread_id
	                AND event_type NOT IN ('thread.created', 'thread.deleted')
	                AND NOT (
	                  event_type = 'run.updated'
	                  AND json_extract(payload_json, '$.status') = 'running'
	                )
	            )`,
	            // The purge deletes settled requests and clears a failed one's error.
	            sql`EXISTS (
	              SELECT 1 FROM orchestration_v2_effect_outbox AS effect
	              WHERE effect.thread_id = thread.thread_id
	                AND effect.effect_type <> 'thread-content.purge'
	                AND (
	                  effect.status IN ('succeeded', 'cancelled')
	                  OR (effect.status = 'failed' AND effect.last_error IS NOT NULL)
	                )
	            )`,
	            ...DELETED_THREAD_CONTENT_TABLES.map(
	              (table) =>
	                sql`EXISTS (SELECT 1 FROM ${sql(table)} WHERE thread_id = thread.thread_id)`,
	            ),
	          ])
	    }
	`.pipe(readOnly);

	const deletionMutex = yield* make$133(1);
	let deletedThreadCheckpointPending = true;
	let deletedThreadDiskCleanupReady = false;
	const checkpointDeletedThreads = gen(function* () {
	  if (!deletedThreadCheckpointPending) return;
	  const [checkpoint] = yield* sql`PRAGMA wal_checkpoint(TRUNCATE)`;
	  // SQLITE_BUSY is returned as a result row, so keep the retry pending.
	  if (checkpoint?.busy === 0) deletedThreadCheckpointPending = false;
	});
	const prepareDeletedThreadDiskCleanup = gen(function* () {
	  if (deletedThreadDiskCleanupReady) return;
	  if ((yield* sql`
	    SELECT 1 FROM sqlite_schema WHERE name = 'orchestration_v2_message_search'
	  `).length > 0) {
	    yield* sql`
	      INSERT INTO orchestration_v2_message_search (orchestration_v2_message_search, rank)
	      VALUES ('secure-delete', 1)
	    `;
	  }
	  const migrated = yield* sql`
	    SELECT 1 FROM orchestration_v2_projection_metadata
	    WHERE projection_name = ${DELETED_THREAD_DISK_CLEANUP}
	  `;
	  if (migrated.length === 0) {
	    // Old FTS segments can still contain terms after their messages were removed.
	    yield* rebuildMessageSearch(sql);
	    yield* sql`VACUUM`;
	    // The contentless search index uses message rowids, which VACUUM may change.
	    yield* rebuildMessageSearch(sql);
	    yield* writeMetadata(DELETED_THREAD_DISK_CLEANUP, 0, yield* now);
	  }
	  deletedThreadDiskCleanupReady = true;
	});
	const purgeThreads = fnUntraced(function* (deletedThreadId, betweenPages) {
	  yield* prepareDeletedThreadDiskCleanup;
	  const threads = yield* purgeableThreads(deletedThreadId);
	  if (threads.length > 0) deletedThreadCheckpointPending = true;
	  const purgedAt = formatIso(yield* now);
	  let purged = 0;
	  // Each statement commits on its own, so a huge thread never holds the writer for long.
	  const drain = fnUntraced(function* (deleteBatch) {
	    for (;;) {
	      const rows = yield* deleteBatch;
	      purged += rows.length;
	      yield* yieldNow;
	      yield* betweenPages;
	      if (rows.length < PURGE_BATCH_SIZE) return;
	    }
	  });
	  for (const { thread_id: threadId } of threads) {
	    const tombstone = sql`(
	      SELECT json_remove(json_set(payload_json, '$.title', ${DELETED_THREAD_TITLE}), '$.guestShare')
	      FROM orchestration_v2_projection_threads WHERE thread_id = ${threadId}
	    )`;
	    yield* sql`
	      UPDATE orchestration_events
	      SET payload_json = json_remove(
	        json_set(payload_json, '$.title', ${DELETED_THREAD_TITLE}),
	        '$.guestShare'
	      )
	      WHERE application_event_version = 2
	        AND aggregate_kind = 'thread'
	        AND stream_id = ${threadId}
	        AND event_type IN ('thread.created', 'thread.deleted')
	    `;
	    // The head row only holds the stream's position, so any other head becomes the tombstone.
	    // First, so the head never borrows a prompt from an anchor already deleted below.
	    yield* sql`
	      UPDATE orchestration_events
	      SET event_type = 'thread.deleted', payload_json = ${tombstone}, metadata_json = '{}'
	      WHERE sequence = (
	          SELECT MAX(sequence) FROM orchestration_events
	          WHERE application_event_version = 2
	            AND aggregate_kind = 'thread'
	            AND stream_id = ${threadId}
	        )
	        AND event_type NOT IN ('thread.created', 'thread.deleted')
	        AND NOT (
	          event_type = 'run.updated' AND json_extract(payload_json, '$.status') = 'running'
	        )
	    `;
	    for (const table of DELETED_THREAD_CONTENT_TABLES) {
	      yield* drain(sql`
	        DELETE FROM ${sql(table)}
	        WHERE rowid IN (
	          SELECT rowid FROM ${sql(table)} WHERE thread_id = ${threadId} LIMIT ${PURGE_BATCH_SIZE}
	        )
	        RETURNING 1 AS purged
	      `);
	    }
	    // Keep only what the pruner keeps for any stream: replay still delivers the deletion.
	    yield* drain(sql`
	      DELETE FROM orchestration_events
	      WHERE sequence IN (
	        SELECT sequence FROM orchestration_events
	          INDEXED BY idx_orchestration_events_agent_stream_sequence
	        WHERE application_event_version = 2
	          AND aggregate_kind = 'thread'
	          AND stream_id = ${threadId}
	          AND event_type NOT IN ('thread.created', 'thread.deleted')
	          AND NOT (
	            event_type = 'run.updated' AND json_extract(payload_json, '$.status') = 'running'
	          )
	          AND sequence < (
	            SELECT MAX(sequence) FROM orchestration_events
	            WHERE application_event_version = 2
	              AND aggregate_kind = 'thread'
	              AND stream_id = ${threadId}
	          )
	        -- Newest first: a row borrowing its prompt goes before the anchor it borrows from.
	        ORDER BY sequence DESC
	        LIMIT ${PURGE_BATCH_SIZE}
	      )
	      RETURNING 1 AS purged
	    `);
	    // Settled requests can hold answers, feedback, and titles. A failed one stays as the
	    // marker that keeps a deleted thread's worktree, so only its text goes.
	    yield* sql`
	      DELETE FROM orchestration_v2_effect_outbox
	      WHERE thread_id = ${threadId} AND status IN ('succeeded', 'cancelled')
	    `;
	    yield* sql`
	      UPDATE orchestration_v2_effect_outbox
	      SET payload_json = CASE
	        WHEN json_type(payload_json, '$.title') = 'text'
	          THEN json_set(payload_json, '$.title', ${DELETED_THREAD_TITLE})
	        ELSE json_remove(payload_json, '$.feedback', '$.answers')
	      END,
	        last_error = NULL
	      WHERE thread_id = ${threadId} AND status = 'failed'
	    `;
	    // Its v1 events then go with the imported-history prune, and no import refills it.
	    yield* sql`
	      UPDATE orchestration_v2_legacy_imports
	      SET transcript_imported_at = ${purgedAt}
	      WHERE thread_id = ${threadId} AND transcript_imported_at IS NULL
	    `;
	    // Last, because the new title is what marks the purge as done.
	    yield* sql`
	      UPDATE projection_threads SET title = ${DELETED_THREAD_TITLE} WHERE thread_id = ${threadId}
	    `;
	    yield* sql`
	      UPDATE orchestration_v2_projection_threads
	      SET title = ${DELETED_THREAD_TITLE}, payload_json = ${tombstone}
	      WHERE thread_id = ${threadId}
	    `;
	  }
	  yield* checkpointDeletedThreads;
	  return purged;
	}, deletionMutex.withPermits(1));

	const purgeDeletedThread = (threadId) =>
	  purgeThreads(threadId, void_$1).pipe(
	    withSpan("ProjectionMaintenance.purgeDeletedThread"),
	    mapError(
	      (cause) => new ProjectionMaintenanceError({ operation: "purge deleted thread", cause }),
	    ),
	  );

	const purgeDeletedThreads = (betweenPages = void_$1) =>
	  purgeThreads(undefined, betweenPages).pipe(
	    mapError((cause) => new ProjectionMaintenanceError({ operation: "purge deleted threads", cause })),
	  );
}

function replaceOnce(source, anchor, replacement) {
  if (source.split(anchor).length !== 2) {
    throw new Error(`T3 0.1.10 会话内容清理补丁锚点不匹配：${anchor.split('\n')[0]}`);
  }
  return source.replace(anchor, () => replacement);
}

export function patchThreadContentMaintenance(scratch) {
  const dist = join(scratch, 'apps/server/dist');
  const path = join(dist, 'ManagedEndpointRuntime-BwLSmT4D.mjs');
  const persistence = join(dist, 'relayTracing-DzPH5i5n.mjs');
  const layerStart = 'const layer$56 = effect(ProjectionMaintenanceV2, gen(function* () {\n\tconst sql = yield* SqlClient;';
  const source = threadContentSource.toString().split('\n').slice(1, -1).join('\n');
  const pruneStart = '\tconst pruneEventStore = fn("ProjectionMaintenance.pruneEventStore")';
  const legacyPrune = '\t\tconst legacy = yield* pruneImportedLegacyHistory(head, bounds[0]?.receipt_row_id ?? 0, betweenPages);';
  const receiptCount = '\t\t\tdeletedReceiptCount: legacy.deletedReceiptCount,';
  const layerReturn = 'return ProjectionMaintenanceV2.of({ pruneEventStore });';
  let bundle = readFileSync(path, 'utf8');
  if (!bundle.includes(layerStart)) throw new Error('T3 0.1.10 会话内容清理层与固定产物不匹配。');
  bundle = replaceOnce(bundle, pruneStart, source + '\n' + pruneStart);
  bundle = replaceOnce(bundle, legacyPrune, '\t\tconst purgedRowCount = yield* purgeThreads(undefined, betweenPages);\n' + legacyPrune);
  bundle = replaceOnce(bundle, receiptCount, receiptCount + '\n\t\t\tpurgedRowCount,');
  bundle = replaceOnce(bundle, layerReturn, 'return ProjectionMaintenanceV2.of({ pruneEventStore, purgeDeletedThread, purgeDeletedThreads });');
  writeFileSync(path, bundle);
  const foreignKeys = '\tyield* sql`PRAGMA foreign_keys = ON;`;';
  writeFileSync(persistence, replaceOnce(readFileSync(persistence, 'utf8'), foreignKeys,
    foreignKeys + '\n\tyield* sql`PRAGMA secure_delete = ON;`;'));
}
