use std::error::Error;
use std::fs;
use std::process::Command;
use std::sync::mpsc;
use std::thread;
use std::time::SystemTime;

fn main() -> Result<(), Box<dyn Error>> {
    if std::env::args().nth(1).as_deref() == Some("--child") {
        println!("codex-win7-child-ok");
        return Ok(());
    }

    println!("os={}", std::env::consts::OS);
    let (sender, receiver) = mpsc::channel();
    // 标准库的线程、等待和进程创建都是后端启动所需的基础能力。
    let worker = thread::spawn(move || sender.send(42));
    assert_eq!(receiver.recv()?, 42);
    worker.join().map_err(|_| "worker panicked")??;
    println!("thread_and_channel=ok");

    let unique = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH)?.as_nanos();
    let directory = std::env::temp_dir().join(format!("codex-win7-probe-{}-{unique}", std::process::id()));
    fs::create_dir(&directory)?;
    let file_check = (|| -> Result<(), Box<dyn Error>> {
        let file_path = directory.join("中文路径.txt");
        fs::write(&file_path, "Codex Win7 文件读写")?;
        assert_eq!(fs::read_to_string(&file_path)?, "Codex Win7 文件读写");
        Ok(())
    })();
    fs::remove_dir_all(&directory)?;
    file_check?;
    println!("unicode_file_io=ok");

    let child = Command::new(std::env::current_exe()?).arg("--child").output()?;
    assert!(child.status.success(), "child process failed: {:?}", child.status);
    assert_eq!(String::from_utf8(child.stdout)?.trim(), "codex-win7-child-ok");
    println!("child_process_and_pipe=ok");
    println!("probe=passed");
    Ok(())
}
