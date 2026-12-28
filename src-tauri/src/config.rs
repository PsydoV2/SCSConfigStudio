//! Reads and writes `config.cfg` and its backups. The frontend parses the text
//! (`src/renderer/lib/configFormat.ts`); everything that touches the disk is here.

use std::{
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

use serde::Serialize;
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

use crate::{
    game,
    paths::{self, GameId, GamePathInfo},
    settings,
};

const BACKUP_PREFIX: &str = "config.cfg.bak_";
const MAX_BACKUPS_PER_GAME: usize = 25;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ErrorCode {
    NotFound,
    ReadFailed,
    WriteFailed,
    GameRunning,
    GameStatusUnknown,
    InvalidBackup,
}

/// Last file the app wrote itself, so the watcher can ignore that change.
#[derive(Default)]
pub struct OwnWrites(Mutex<Vec<(PathBuf, f64)>>);

impl OwnWrites {
    fn record(&self, path: &Path) {
        let Some(mtime) = mtime_ms(path) else { return };
        let mut writes = self.0.lock().unwrap();
        writes.retain(|(p, _)| !paths::same(p, path));
        writes.push((path.into(), mtime));
    }

    pub fn contains(&self, path: &Path, mtime: f64) -> bool {
        self.0
            .lock()
            .unwrap()
            .iter()
            .any(|(p, m)| *m == mtime && paths::same(p, path))
    }
}

/// Serialises writes, so two saves can't interleave.
#[derive(Default)]
pub struct WriteLock(Mutex<()>);

// ─── Files ───────────────────────────────────────────────────────────────────

pub fn mtime_ms(path: &Path) -> Option<f64> {
    let modified = fs::metadata(path).ok()?.modified().ok()?;
    Some(modified.duration_since(UNIX_EPOCH).ok()?.as_secs_f64() * 1000.0)
}

fn read_text(path: &Path) -> io::Result<String> {
    Ok(String::from_utf8_lossy(&fs::read(path)?).into_owned())
}

fn has_uset_line(content: &str) -> bool {
    content.lines().any(|line| {
        let mut words = line.trim_start_matches('\u{feff}').split_whitespace();
        words.next() == Some("uset") && words.next().is_some()
    })
}

/// Writes to a temporary file and renames it over `path`. Falls back to a direct write if the
/// rename is refused, for example because a virus scanner has the file open.
fn write_atomic(path: &Path, content: &[u8]) -> io::Result<()> {
    let mut tmp = path.as_os_str().to_owned();
    tmp.push(".tmp");
    let tmp = PathBuf::from(tmp);
    let mut file = fs::File::create(&tmp)?;
    file.write_all(content)?;
    file.sync_all()?;
    drop(file);
    if fs::rename(&tmp, path).is_err() {
        let written = fs::write(path, content);
        let _ = fs::remove_file(&tmp);
        return written;
    }
    Ok(())
}

// ─── Backups ─────────────────────────────────────────────────────────────────

fn backup_time(path: &Path) -> Option<u64> {
    let digits = path.file_name()?.to_str()?.strip_prefix(BACKUP_PREFIX)?;
    if !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    // Larger numbers are not exact in JavaScript.
    digits.parse().ok().filter(|n| *n < (1 << 53))
}

fn create_backup(config: &Path, content: &[u8]) -> io::Result<PathBuf> {
    let mut time = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as u64);
    loop {
        let path = config.with_file_name(format!("{BACKUP_PREFIX}{time}"));
        match fs::File::create_new(&path) {
            Ok(mut file) => {
                if let Err(err) = file.write_all(content).and_then(|()| file.sync_all()) {
                    drop(file);
                    let _ = fs::remove_file(&path);
                    return Err(err);
                }
                return Ok(path);
            }
            Err(err) if err.kind() == io::ErrorKind::AlreadyExists => time += 1,
            Err(err) => return Err(err),
        }
    }
}

/// Newest first.
fn scan_backups(config: &Path) -> Vec<(u64, PathBuf)> {
    let Some(entries) = config.parent().and_then(|dir| fs::read_dir(dir).ok()) else {
        return vec![];
    };
    let mut backups: Vec<_> = entries
        .flatten()
        .filter_map(|e| Some((backup_time(&e.path())?, e.path())))
        .collect();
    backups.sort_by(|a, b| b.cmp(a));
    backups
}

/// Keeps the newest backups plus the oldest one, which is the config from before the app was used.
fn prune_backups(config: &Path, keep: &[&Path]) {
    let backups = scan_backups(config);
    if backups.len() <= MAX_BACKUPS_PER_GAME {
        return;
    }
    for (_, path) in &backups[MAX_BACKUPS_PER_GAME - 1..backups.len() - 1] {
        if !keep.iter().any(|k| paths::same(k, path))
            && let Err(err) = fs::remove_file(path)
        {
            eprintln!("[backups] Failed to prune {}: {err}", path.display());
        }
    }
}

// ─── Results ─────────────────────────────────────────────────────────────────

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadResult {
    success: bool,
    config_path: PathBuf,
    #[serde(skip_serializing_if = "Option::is_none")]
    content: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    mtime_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error_code: Option<ErrorCode>,
}

#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WriteResult {
    success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    backup_path: Option<PathBuf>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    unchanged: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error_code: Option<ErrorCode>,
}

type Failure = (ErrorCode, String);

impl From<Result<WriteResult, Failure>> for WriteResult {
    fn from(result: Result<WriteResult, Failure>) -> Self {
        result.unwrap_or_else(|(code, error)| Self {
            error: Some(error),
            error_code: Some(code),
            ..Self::default()
        })
    }
}

#[derive(Default, Serialize)]
pub struct SimpleResult {
    success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

impl From<Result<(), String>> for SimpleResult {
    fn from(result: Result<(), String>) -> Self {
        Self {
            success: result.is_ok(),
            error: result.err(),
        }
    }
}

#[derive(Default, Serialize)]
pub struct PickResult {
    success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    path: Option<PathBuf>,
    canceled: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Backup {
    path: PathBuf,
    file_name: String,
    created_at: u64,
    size_bytes: usize,
    content: String,
}

// ─── Operations ──────────────────────────────────────────────────────────────

/// Replaces `original` with `content`, after backing up the file.
fn save(config: &Path, original: &str, content: &str) -> Result<WriteResult, Failure> {
    let failed = |err: io::Error| {
        (
            ErrorCode::WriteFailed,
            format!("Failed to save config: {err}"),
        )
    };
    let on_disk = fs::read(config).map_err(failed)?;
    if String::from_utf8_lossy(&on_disk) != original {
        return Err((
            ErrorCode::WriteFailed,
            "config.cfg changed on disk in the meantime. Try again.".into(),
        ));
    }
    if content == original {
        return Ok(WriteResult {
            success: true,
            unchanged: true,
            ..Default::default()
        });
    }
    if !has_uset_line(content) {
        return Err((
            ErrorCode::WriteFailed,
            "Refused to write a config without `uset` lines.".into(),
        ));
    }
    let backup = create_backup(config, &on_disk).map_err(failed)?;
    write_atomic(config, content.as_bytes()).map_err(failed)?;
    prune_backups(config, &[&backup]);
    Ok(WriteResult {
        success: true,
        backup_path: Some(backup),
        ..Default::default()
    })
}

fn check_backup(config: &Path, backup: &Path) -> Result<(), Failure> {
    let same_dir =
        matches!((backup.parent(), config.parent()), (Some(a), Some(b)) if paths::same(a, b));
    if backup_time(backup).is_none() || !same_dir {
        return Err((
            ErrorCode::InvalidBackup,
            "Not a backup of this game's config.".into(),
        ));
    }
    if !backup.is_file() {
        return Err((
            ErrorCode::NotFound,
            format!("Backup not found: {}", backup.display()),
        ));
    }
    Ok(())
}

/// Copies a backup over the config. The current file is backed up first, so this can be undone.
fn restore(config: &Path, backup: &Path) -> Result<WriteResult, Failure> {
    let failed = |err: io::Error| {
        (
            ErrorCode::WriteFailed,
            format!("Failed to restore backup: {err}"),
        )
    };
    let content = fs::read(backup).map_err(failed)?;
    if !has_uset_line(&String::from_utf8_lossy(&content)) {
        return Err((
            ErrorCode::InvalidBackup,
            "Backup file does not look like a config.cfg.".into(),
        ));
    }
    let mut previous = None;
    if config.is_file() {
        let current = fs::read(config).map_err(failed)?;
        if current == content {
            return Ok(WriteResult {
                success: true,
                unchanged: true,
                ..Default::default()
            });
        }
        previous = Some(create_backup(config, &current).map_err(failed)?);
    }
    write_atomic(config, &content).map_err(failed)?;
    let mut keep = vec![backup];
    keep.extend(previous.as_deref());
    prune_backups(config, &keep);
    Ok(WriteResult {
        success: true,
        backup_path: previous,
        ..Default::default()
    })
}

/// Refuses while the game runs, or when that can't be determined, unless `force` is set.
fn game_guard(app: &AppHandle, id: GameId, force: bool, verb: &str) -> Result<(), Failure> {
    if force {
        return Ok(());
    }
    let state = game::refresh(app).of(id);
    if state.unknown {
        return Err((
            ErrorCode::GameStatusUnknown,
            "Couldn't check whether the game is running.".into(),
        ));
    }
    if state.running {
        return Err((
            ErrorCode::GameRunning,
            format!(
                "{} is running. The game overwrites config.cfg on exit — close it first or {verb} anyway.",
                id.name()
            ),
        ));
    }
    Ok(())
}

// ─── Commands ────────────────────────────────────────────────────────────────

#[tauri::command(async)]
pub fn read_config(app: AppHandle, game_id: GameId) -> ReadResult {
    let path = paths::config(&app, game_id);
    let mut result = ReadResult {
        success: false,
        config_path: path.clone(),
        content: None,
        mtime_ms: None,
        error: None,
        error_code: None,
    };
    if !path.is_file() {
        result.error = Some(format!("Config file not found at: {}", path.display()));
        result.error_code = Some(ErrorCode::NotFound);
        return result;
    }
    match read_text(&path) {
        Ok(content) => {
            result.success = true;
            result.content = Some(content);
            result.mtime_ms = mtime_ms(&path);
        }
        Err(err) => {
            result.error = Some(format!("Failed to read config: {err}"));
            result.error_code = Some(ErrorCode::ReadFailed);
        }
    }
    result
}

#[tauri::command(async)]
pub fn write_config(
    app: AppHandle,
    game_id: GameId,
    original: String,
    content: String,
    force: bool,
) -> WriteResult {
    let lock = app.state::<WriteLock>();
    let _guard = lock.0.lock().unwrap();
    let path = paths::config(&app, game_id);
    let result =
        game_guard(&app, game_id, force, "save").and_then(|()| save(&path, &original, &content));
    if result.as_ref().is_ok_and(|r| !r.unchanged) {
        app.state::<OwnWrites>().record(&path);
    }
    result.into()
}

#[tauri::command(async)]
pub fn list_backups(app: AppHandle, game_id: GameId) -> Vec<Backup> {
    scan_backups(&paths::config(&app, game_id))
        .into_iter()
        .filter_map(|(created_at, path)| {
            let bytes = fs::read(&path).ok()?;
            Some(Backup {
                file_name: path.file_name()?.to_string_lossy().into_owned(),
                size_bytes: bytes.len(),
                content: String::from_utf8_lossy(&bytes).into_owned(),
                created_at,
                path,
            })
        })
        .collect()
}

#[tauri::command(async)]
pub fn restore_backup(
    app: AppHandle,
    game_id: GameId,
    backup_path: PathBuf,
    force: bool,
) -> WriteResult {
    let lock = app.state::<WriteLock>();
    let _guard = lock.0.lock().unwrap();
    let path = paths::config(&app, game_id);
    let result = check_backup(&path, &backup_path)
        .and_then(|()| game_guard(&app, game_id, force, "restore"))
        .and_then(|()| restore(&path, &backup_path));
    if result.as_ref().is_ok_and(|r| !r.unchanged) {
        app.state::<OwnWrites>().record(&path);
    }
    result.into()
}

#[tauri::command(async)]
pub fn delete_backup(app: AppHandle, backup_path: PathBuf) -> SimpleResult {
    let known = GameId::ALL
        .into_iter()
        .flat_map(|g| [paths::config(&app, g), paths::default_config(&app, g)])
        .any(|config| check_backup(&config, &backup_path).is_ok());
    if !known {
        return Err("Not a backup in a known game folder.".to_string()).into();
    }
    fs::remove_file(&backup_path)
        .map_err(|err| format!("Failed to delete backup: {err}"))
        .into()
}

#[tauri::command(async)]
pub fn pick_config_path(app: AppHandle, window: WebviewWindow, game_id: GameId) -> PickResult {
    let default = paths::default_config(&app, game_id);
    let mut dialog = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Select config.cfg")
        .add_filter("SCS config (config.cfg)", &["cfg"])
        .add_filter("All files", &["*"]);
    if let Some(dir) = default.parent().filter(|d| d.is_dir()) {
        dialog = dialog.set_directory(dir);
    }
    let Some(picked) = dialog.blocking_pick_file().and_then(|p| p.into_path().ok()) else {
        return PickResult {
            canceled: true,
            ..Default::default()
        };
    };
    let error = match read_text(&picked) {
        Err(err) => Some(format!("Could not read file: {err}")),
        Ok(content) if !has_uset_line(&content) => {
            Some("This file doesn't look like an SCS config.cfg (no `uset` lines found).".into())
        }
        Ok(_) => None,
    };
    if error.is_some() {
        return PickResult {
            error,
            ..Default::default()
        };
    }
    settings::update(&app, |s| {
        // Picking the default location is the same as having no custom path.
        if paths::same(&picked, &default) {
            s.custom_paths.remove(&game_id);
        } else {
            s.custom_paths.insert(game_id, picked.clone());
        }
    });
    PickResult {
        success: true,
        path: Some(picked),
        ..Default::default()
    }
}

#[tauri::command(async)]
pub fn clear_custom_path(app: AppHandle, game_id: GameId) -> GamePathInfo {
    settings::update(&app, |s| {
        s.custom_paths.remove(&game_id);
    });
    paths::info(&app, game_id)
}

#[cfg(test)]
mod tests {
    use super::*;

    const OLD: &str = "uset g_traffic \"1\"\r\n";
    const NEW: &str = "uset g_traffic \"3\"\r\n";

    fn setup() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let config = dir.path().join("config.cfg");
        fs::write(&config, OLD).unwrap();
        (dir, config)
    }

    #[test]
    fn save_backs_up_and_replaces() {
        let (dir, config) = setup();
        let result = save(&config, OLD, NEW).unwrap();
        assert_eq!(fs::read_to_string(&config).unwrap(), NEW);
        assert_eq!(
            fs::read_to_string(result.backup_path.unwrap()).unwrap(),
            OLD
        );
        assert_eq!(
            fs::read_dir(dir.path()).unwrap().count(),
            2,
            "no temporary file left"
        );
    }

    #[test]
    fn save_skips_unchanged_and_refuses_stale_or_empty_content() {
        let (_dir, config) = setup();
        assert!(save(&config, OLD, OLD).unwrap().unchanged);
        assert_eq!(
            save(&config, NEW, OLD).unwrap_err().0,
            ErrorCode::WriteFailed
        );
        assert_eq!(
            save(&config, OLD, "").unwrap_err().0,
            ErrorCode::WriteFailed
        );
        assert_eq!(fs::read_to_string(&config).unwrap(), OLD);
        assert!(scan_backups(&config).is_empty());
    }

    #[test]
    fn backup_keeps_the_exact_bytes() {
        let (_dir, config) = setup();
        let bytes = b"uset g_traffic \"1\"\n# caf\xe9\n";
        fs::write(&config, bytes).unwrap();
        let original = read_text(&config).unwrap();
        let backup = save(&config, &original, NEW).unwrap().backup_path.unwrap();
        assert_eq!(fs::read(backup).unwrap(), bytes);
    }

    #[test]
    fn restore_can_be_undone() {
        let (_dir, config) = setup();
        let backup = save(&config, OLD, NEW).unwrap().backup_path.unwrap();
        check_backup(&config, &backup).unwrap();
        let undo = restore(&config, &backup).unwrap().backup_path.unwrap();
        assert_eq!(fs::read_to_string(&config).unwrap(), OLD);
        restore(&config, &undo).unwrap();
        assert_eq!(fs::read_to_string(&config).unwrap(), NEW);
    }

    #[test]
    fn only_backups_next_to_the_config_are_accepted() {
        let (dir, config) = setup();
        let other = tempfile::tempdir().unwrap();
        for path in [
            config.clone(),
            dir.path().join("config.cfg.bak_12x"),
            dir.path().join("config.cfg.bak_"),
            other.path().join("config.cfg.bak_1"),
            dir.path().join("sub").join("..").join("config.cfg.bak_1"),
        ] {
            assert_eq!(
                check_backup(&config, &path).unwrap_err().0,
                ErrorCode::InvalidBackup,
                "{path:?}"
            );
        }
        let missing = dir.path().join("config.cfg.bak_1");
        assert_eq!(
            check_backup(&config, &missing).unwrap_err().0,
            ErrorCode::NotFound
        );
    }

    #[test]
    fn prune_keeps_newest_oldest_and_protected() {
        let (_dir, config) = setup();
        for i in 1..=30 {
            fs::write(config.with_file_name(format!("{BACKUP_PREFIX}{i}")), OLD).unwrap();
        }
        prune_backups(
            &config,
            &[&config.with_file_name(format!("{BACKUP_PREFIX}3"))],
        );
        let times: Vec<_> = scan_backups(&config).into_iter().map(|(t, _)| t).collect();
        assert_eq!(times, (7..=30).rev().chain([3, 1]).collect::<Vec<_>>());
    }
}
