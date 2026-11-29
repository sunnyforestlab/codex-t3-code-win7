function useT3Win7ApprovalFocus(routeKey, displayKey, list, rows, approvals) {
  Z.useEffect(() => {
    let frame;
    let target;
    let positioning = false;
    const locate = () => {
      const jump = window.__t3Win7ApprovalJump;
      if (!jump || jump.key !== routeKey || displayKey !== routeKey || jump.expires < Date.now()) return;
      const request = approvals.find((approval) => approval.responseCapability === 'live');
      if (!request) return;
      const card = document.querySelector('[data-t3-win7-approval-id="' + CSS.escape(request.requestId) + '"]');
      if (card) {
        window.__t3Win7ApprovalJump = undefined;
        card.scrollIntoView({ block: 'center' });
        card.focus({ preventScroll: true });
        return;
      }
      if (target !== request.requestId && list.current && !positioning) {
        const index = rows.findIndex((row) => {
          const entries = row.kind === 'work' ? row.groupedEntries
            : row.kind === 'work-live' ? [row.entry, ...row.groupedEntries] : [];
          return entries.some((entry) => entry.projectedItem?.item?.requestId === request.requestId);
        });
        positioning = true;
        target = request.requestId;
        const scroll = index < 0 ? list.current.scrollToEnd({ animated: false })
          : list.current.scrollToIndex({ index, animated: false });
        Promise.resolve(scroll).catch(() => {}).finally(() => { positioning = false; });
      }
      frame = requestAnimationFrame(locate);
    };
    const onRequest = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(locate);
    };
    window.addEventListener('t3-win7-approval-jump', onRequest);
    onRequest();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('t3-win7-approval-jump', onRequest);
    };
  }, [routeKey, displayKey, list, rows, approvals]);
}
