//! Which language the app speaks: the saved choice, or the system's.

use std::sync::OnceLock;

use serde::Serialize;

use crate::settings::model::LanguagePreference;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    En,
    It,
}

pub fn effective(preference: LanguagePreference, system: Language) -> Language {
    match preference {
        LanguagePreference::System => system,
        LanguagePreference::En => Language::En,
        LanguagePreference::It => Language::It,
    }
}

/// The system's display language. Read once, so a change to it applies at the next launch.
pub fn system() -> Language {
    static SYSTEM: OnceLock<Language> = OnceLock::new();
    *SYSTEM.get_or_init(detect)
}

#[cfg(windows)]
fn detect() -> Language {
    // SAFETY: takes no arguments and only reads the user's setting.
    let id = unsafe { windows_sys::Win32::Globalization::GetUserDefaultUILanguage() };
    from_windows_language_id(id)
}

#[cfg(target_os = "macos")]
fn detect() -> Language {
    let output = std::process::Command::new("/usr/bin/defaults")
        .args(["read", "-g", "AppleLanguages"])
        .output();
    match output {
        Ok(output) => from_apple_languages(&String::from_utf8_lossy(&output.stdout)),
        Err(error) => {
            log::warn!("cannot read the system language, using English: {error}");
            Language::En
        }
    }
}

#[cfg(all(unix, not(target_os = "macos")))]
fn detect() -> Language {
    let variables = ["LANGUAGE", "LC_ALL", "LC_MESSAGES", "LANG"];
    from_locale_variables(variables.map(|name| std::env::var(name).ok()))
}

/// The language part of a tag like `it`, `it-CH` or `it_IT.UTF-8`.
#[cfg(any(unix, test))]
fn from_tag(tag: &str) -> Language {
    match tag.split(['_', '-', '.', '@']).next() {
        Some("it") => Language::It,
        _ => Language::En,
    }
}

// The parsers also compile for tests, so all three systems' rules are tested on any of them.
#[cfg(any(windows, test))]
fn from_windows_language_id(id: u16) -> Language {
    const PRIMARY_LANGUAGE_MASK: u16 = 0x3ff;
    const ITALIAN: u16 = 0x10;
    if id & PRIMARY_LANGUAGE_MASK == ITALIAN {
        Language::It
    } else {
        Language::En
    }
}

/// Reads the preferred language from `defaults`' list format: `(\n    "it-IT",\n    ...`.
#[cfg(any(target_os = "macos", test))]
fn from_apple_languages(list: &str) -> Language {
    list.split(['(', ')', ',', '\n'])
        .map(|entry| entry.trim().trim_matches('"'))
        .find(|entry| !entry.is_empty())
        .map_or(Language::En, from_tag)
}

/// Takes the variables in priority order. `LANGUAGE` can itself be a list, like `it:en`.
#[cfg(any(all(unix, not(target_os = "macos")), test))]
fn from_locale_variables(values: [Option<String>; 4]) -> Language {
    values
        .into_iter()
        .flatten()
        .find(|value| !value.is_empty())
        .map_or(Language::En, |value| {
            from_tag(value.split(':').next().unwrap_or_default())
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_saved_choice_wins_over_the_system() {
        use LanguagePreference as Preference;

        assert_eq!(effective(Preference::System, Language::It), Language::It);
        assert_eq!(effective(Preference::En, Language::It), Language::En);
        assert_eq!(effective(Preference::It, Language::En), Language::It);
    }

    #[test]
    fn windows_italian_in_any_region_is_italian() {
        for italian in [0x0410, 0x0810] {
            assert_eq!(from_windows_language_id(italian), Language::It);
        }
        // English, French and "no language".
        for other in [0x0409, 0x040c, 0] {
            assert_eq!(from_windows_language_id(other), Language::En);
        }
    }

    #[test]
    fn macos_takes_the_first_preferred_language() {
        let italian = "(\n    \"it-IT\",\n    \"en-IT\"\n)\n";
        assert_eq!(from_apple_languages(italian), Language::It);
        assert_eq!(from_apple_languages("(\n    it\n)"), Language::It);
        for other in ["(\n    \"en-IT\",\n    \"it-IT\"\n)", "(\n)", "", "garbage"] {
            assert_eq!(from_apple_languages(other), Language::En, "{other:?}");
        }
    }

    fn locale(values: [&str; 4]) -> Language {
        from_locale_variables(values.map(|value| Some(value.to_string())))
    }

    #[test]
    fn linux_takes_the_first_variable_that_is_set() {
        assert_eq!(locale(["it:en", "en_US.UTF-8", "", ""]), Language::It);
        assert_eq!(locale(["", "it_CH.UTF-8", "en_US", ""]), Language::It);
        assert_eq!(locale(["", "", "it_IT@euro", "en_US"]), Language::It);
        assert_eq!(locale(["", "", "", "it"]), Language::It);
        assert_eq!(locale(["en", "it_IT", "it_IT", "it_IT"]), Language::En);
    }

    #[test]
    fn linux_falls_back_to_english() {
        for other in ["", "C", "fr_FR.UTF-8", "ita-foo", ":::", "\u{fffd}"] {
            assert_eq!(locale(["", "", "", other]), Language::En, "{other:?}");
        }
        assert_eq!(
            from_locale_variables([None, None, None, None]),
            Language::En
        );
    }
}
