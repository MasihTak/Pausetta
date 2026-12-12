use std::fmt;

use serde::ser::SerializeStruct;
use serde::{Serialize, Serializer};

/// Which rule a rejected change broke, so the frontend can explain it in its own language.
#[derive(Debug, Clone, Copy)]
pub enum InvalidSetting {
    Interval,
    IdleTime,
    QuietHours,
}

#[derive(Debug)]
pub enum SettingsError {
    /// The request was rejected; the message is for the log.
    Validation(InvalidSetting, String),
    Database(rusqlite::Error),
    Autostart(String),
}

impl fmt::Display for SettingsError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            SettingsError::Validation(_, message) => formatter.write_str(message),
            SettingsError::Database(error) => write!(formatter, "settings database error: {error}"),
            SettingsError::Autostart(message) => {
                write!(formatter, "could not update the login item: {message}")
            }
        }
    }
}

impl std::error::Error for SettingsError {}

impl From<rusqlite::Error> for SettingsError {
    fn from(error: rusqlite::Error) -> Self {
        SettingsError::Database(error)
    }
}

/// Commands hand the frontend `{ kind, detail }`: it words the message, and `detail` is the
/// database's or the OS's own text. `src/locales/` has one `saveError` text per kind.
impl Serialize for SettingsError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let (kind, detail) = match self {
            SettingsError::Validation(InvalidSetting::Interval, _) => ("invalidInterval", None),
            SettingsError::Validation(InvalidSetting::IdleTime, _) => ("invalidIdleTime", None),
            SettingsError::Validation(InvalidSetting::QuietHours, _) => ("invalidQuietHours", None),
            SettingsError::Database(error) => ("database", Some(error.to_string())),
            SettingsError::Autostart(message) => ("loginItem", Some(message.clone())),
        };
        let mut error = serializer.serialize_struct("SettingsError", 2)?;
        error.serialize_field("kind", kind)?;
        error.serialize_field("detail", &detail)?;
        error.end()
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn the_frontend_gets_a_kind_to_translate_and_any_raw_detail() {
        let rejected = |rule| json!(SettingsError::Validation(rule, "log text".into()));
        let database = SettingsError::Database(rusqlite::Error::InvalidQuery);
        let detail = database
            .to_string()
            .replace("settings database error: ", "");

        for (rule, kind) in [
            (InvalidSetting::Interval, "invalidInterval"),
            (InvalidSetting::IdleTime, "invalidIdleTime"),
            (InvalidSetting::QuietHours, "invalidQuietHours"),
        ] {
            assert_eq!(rejected(rule), json!({ "kind": kind, "detail": null }));
        }
        assert_eq!(
            json!(database),
            json!({ "kind": "database", "detail": detail })
        );
        assert_eq!(
            json!(SettingsError::Autostart("denied".into())),
            json!({ "kind": "loginItem", "detail": "denied" })
        );
    }
}
