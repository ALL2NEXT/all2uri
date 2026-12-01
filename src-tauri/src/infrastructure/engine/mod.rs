mod process;
mod sing_box;
mod xray;

pub(crate) use process::CoreProcess;
use serde::Deserialize;

#[derive(Debug, Clone, Copy, Deserialize, PartialEq, Eq)]
#[cfg_attr(test, derive(serde::Serialize))]
pub(crate) enum CoreKind {
    #[serde(rename = "sing-box")]
    SingBox,
    #[serde(rename = "xray")]
    Xray,
}

impl CoreKind {
    fn name(self) -> &'static str {
        match self {
            Self::SingBox => "sing-box",
            Self::Xray => "Xray",
        }
    }

    fn executable(self) -> &'static str {
        match self {
            Self::SingBox => "sing-box.exe",
            Self::Xray => "xray.exe",
        }
    }
}
