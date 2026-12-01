use super::{UnlockProbe, http::UnlockHttpResponse};
use crate::modules::testing::model::UnlockResult;
use serde_json::Value;

pub(super) fn unlock_result(
    probe: &UnlockProbe,
    state: &str,
    detail: impl Into<String>,
    status_code: Option<u16>,
) -> UnlockResult {
    UnlockResult {
        id: probe.id.to_string(),
        name: probe.name.to_string(),
        state: state.to_string(),
        detail: detail.into(),
        ip_risk: None,
        status_code,
    }
}

pub(super) fn unlock_error(probe: &UnlockProbe, error: impl std::fmt::Display) -> UnlockResult {
    unlock_result(probe, "error", format!("请求失败：{error}"), None)
}

pub(super) fn contains_any(value: &str, markers: &[&str]) -> bool {
    let value = value.to_ascii_lowercase();
    markers
        .iter()
        .any(|marker| value.contains(&marker.to_ascii_lowercase()))
}

pub(super) fn json_string(body: &str, keys: &[&str]) -> Option<String> {
    let value = serde_json::from_str::<Value>(body).ok()?;
    let mut current = &value;
    for key in keys {
        current = current.get(*key)?;
    }
    current.as_str().map(str::to_string)
}

pub(super) fn jsonish_string(body: &str, key: &str) -> Option<String> {
    let marker = format!("\"{key}\"");
    let after_key = body.get(body.find(&marker)? + marker.len()..)?;
    let after_colon = after_key.get(after_key.find(':')? + 1..)?.trim_start();
    let quoted = after_colon.strip_prefix('"')?;
    Some(quoted.get(..quoted.find('"')?)?.to_string())
}

pub(super) fn json_bool(body: &str, key: &str) -> Option<bool> {
    serde_json::from_str::<Value>(body)
        .ok()?
        .get(key)?
        .as_bool()
}

pub(super) fn trace_region(body: &str) -> Option<String> {
    body.lines()
        .find_map(|line| line.strip_prefix("loc="))
        .filter(|value| value.len() == 2 && value.bytes().all(|byte| byte.is_ascii_uppercase()))
        .map(str::to_string)
}

// 按服务的 HTTP 状态和响应内容区分支持、部分可用、受限与待确认。
pub(super) fn classify_unlock(probe: &UnlockProbe, response: &UnlockHttpResponse) -> UnlockResult {
    let code = response.status_code;
    let body = response.body.to_ascii_lowercase();
    let reachable = (200..400).contains(&code);
    let region = || {
        trace_region(&response.body)
            .map(|value| format!("；出口地区 {value}"))
            .unwrap_or_default()
    };
    match probe.id {
        "google_cn" => {
            if response
                .final_url
                .to_ascii_lowercase()
                .contains("google.cn")
                || response
                    .location
                    .as_deref()
                    .is_some_and(|value| value.to_ascii_lowercase().contains("google.cn"))
            {
                unlock_result(
                    probe,
                    "blocked",
                    "Google 请求被重定向到 google.cn",
                    Some(code),
                )
            } else if code == 204 || (200..300).contains(&code) {
                unlock_result(
                    probe,
                    "unlocked",
                    "Google 端点可访问，未发现送中",
                    Some(code),
                )
            } else {
                unlock_result(
                    probe,
                    "warning",
                    format!("Google 返回 HTTP {code}，无法确认地区状态"),
                    Some(code),
                )
            }
        }
        "copilot" => {
            let blocked = contains_any(
                &body,
                &["not available in your region", "unavailable in your market"],
            );
            if blocked || code != 200 {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Copilot 返回地区限制信号或 HTTP {code}"),
                    Some(code),
                )
            } else {
                unlock_result(probe, "unlocked", "Copilot 网页端可访问", Some(code))
            }
        }
        "claude" => {
            if contains_any(&body, &["not available in your country"]) || code != 200 {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Claude 返回地区限制信号或 HTTP {code}"),
                    Some(code),
                )
            } else {
                unlock_result(
                    probe,
                    "unlocked",
                    format!("Claude 网页端可访问{}", region()),
                    Some(code),
                )
            }
        }
        "gemini" => {
            if code >= 400
                || contains_any(
                    &body,
                    &[
                        "isn't currently supported in your country",
                        "not available in your country",
                    ],
                )
            {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Gemini 返回地区限制信号或 HTTP {code}"),
                    Some(code),
                )
            } else if reachable {
                unlock_result(
                    probe,
                    "unlocked",
                    format!("Gemini 网页端可访问{}", region()),
                    Some(code),
                )
            } else {
                unlock_result(
                    probe,
                    "warning",
                    format!("Gemini 返回 HTTP {code}"),
                    Some(code),
                )
            }
        }
        "llama" | "perplexity" | "sora" => {
            if contains_any(
                &body,
                &[
                    "unsupported_country",
                    "not available in your country",
                    "not supported in your region",
                ],
            ) {
                unlock_result(
                    probe,
                    "blocked",
                    format!("服务响应包含地区限制信号（HTTP {code}）"),
                    Some(code),
                )
            } else if code == 200 || code == 401 {
                unlock_result(
                    probe,
                    "unlocked",
                    format!(
                        "API 端点可达（HTTP {code}，未验证账号或 API 密钥）{}",
                        region()
                    ),
                    Some(code),
                )
            } else {
                unlock_result(
                    probe,
                    "warning",
                    format!("API 返回 HTTP {code}，无法确认地区权限"),
                    Some(code),
                )
            }
        }
        "grok" => {
            if contains_any(
                &body,
                &["not available in your country", "unsupported_country"],
            ) {
                unlock_result(probe, "blocked", "Grok 响应包含地区限制提示", Some(code))
            } else if code == 200 {
                unlock_result(probe, "unlocked", "Grok 网页端可访问", Some(code))
            } else {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Grok 返回 HTTP {code}"),
                    Some(code),
                )
            }
        }
        "netflix" => {
            if contains_any(&body, &["oh no!"]) || !reachable {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Netflix 标题页不可用（HTTP {code}）"),
                    Some(code),
                )
            } else {
                let region = json_string(&response.body, &["requestCountry", "id"])
                    .or_else(|| jsonish_string(&response.body, "geolocation_country"))
                    .unwrap_or_default();
                let suffix = if region.is_empty() {
                    String::new()
                } else {
                    format!("；地区 {region}")
                };
                unlock_result(
                    probe,
                    "unlocked",
                    format!("Netflix 非自制内容可访问{suffix}"),
                    Some(code),
                )
            }
        }
        "disney" => {
            if code >= 400
                || contains_any(&body, &["not available in your region"])
                || response.final_url.to_ascii_lowercase().contains("blocked")
                || response
                    .location
                    .as_deref()
                    .is_some_and(|value| contains_any(value, &["blocked", "unavailable"]))
            {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Disney+ 返回地区限制信号或 HTTP {code}"),
                    Some(code),
                )
            } else {
                unlock_result(probe, "unlocked", "Disney+ 入口可访问", Some(code))
            }
        }
        "bilibili" => {
            let api_code = serde_json::from_str::<Value>(&response.body)
                .ok()
                .and_then(|value| value.get("code")?.as_i64());
            match (code, api_code) {
                (200, Some(0)) => {
                    unlock_result(probe, "unlocked", "哔哩哔哩港澳台番剧可播放", Some(code))
                }
                (200, Some(api_code)) => {
                    let message = json_string(&response.body, &["message"]).unwrap_or_default();
                    unlock_result(
                        probe,
                        "blocked",
                        format!("港澳台番剧受限（API {api_code}）{message}"),
                        Some(code),
                    )
                }
                _ => unlock_result(
                    probe,
                    "warning",
                    format!("哔哩哔哩播放接口返回 HTTP {code} 或无效 JSON"),
                    Some(code),
                ),
            }
        }
        "dazn" => {
            let denied = serde_json::from_str::<Value>(&response.body)
                .ok()
                .and_then(|value| value.get("isAllowed").and_then(Value::as_bool))
                .is_some_and(|value| !value);
            let country = ["geoLocatedCountry", "country", "region"]
                .iter()
                .find_map(|key| json_string(&response.body, &[*key]));
            if code != 200 || denied {
                unlock_result(
                    probe,
                    "blocked",
                    format!("DAZN 拒绝访问或返回 isAllowed=false（HTTP {code}）"),
                    Some(code),
                )
            } else if let Some(country) = country {
                unlock_result(
                    probe,
                    "unlocked",
                    format!("DAZN 允许当前地区 {country}"),
                    Some(code),
                )
            } else {
                unlock_result(
                    probe,
                    "warning",
                    "DAZN 接口可达，但没有可识别的地区字段",
                    Some(code),
                )
            }
        }
        "abema" => {
            if code == 200 {
                unlock_result(probe, "unlocked", "AbemaTV 日本区入口可访问", Some(code))
            } else {
                unlock_result(
                    probe,
                    "blocked",
                    format!("AbemaTV 返回 HTTP {code}"),
                    Some(code),
                )
            }
        }
        "bahamut" => {
            if code == 200 && body.contains("animesn") {
                unlock_result(probe, "unlocked", "巴哈姆特动画播放令牌可用", Some(code))
            } else {
                unlock_result(
                    probe,
                    "blocked",
                    format!("动画疯设备或播放令牌不可用（HTTP {code}）"),
                    Some(code),
                )
            }
        }
        "steam" => {
            let currency = response
                .body
                .split("itemprop=\"priceCurrency\"")
                .nth(1)
                .and_then(|value| value.split("content=\"").nth(1))
                .and_then(|value| value.split('"').next());
            if code == 200 {
                if let Some(currency) = currency {
                    unlock_result(
                        probe,
                        "unlocked",
                        format!("Steam 商店可访问，货币 {currency}"),
                        Some(code),
                    )
                } else {
                    unlock_result(
                        probe,
                        "warning",
                        "Steam 商店可访问，但没有识别到货币代码",
                        Some(code),
                    )
                }
            } else {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Steam 商店返回 HTTP {code}"),
                    Some(code),
                )
            }
        }
        "max" | "prime" => {
            let blocked_markers = if probe.id == "max" {
                &["not available in your region", "unsupported_location"][..]
            } else {
                &[
                    "georestricted",
                    "not-available-in-your-country",
                    "not available in your location",
                ][..]
            };
            let success_markers = if probe.id == "max" {
                &["max", "hbo", "sign in", "login"][..]
            } else {
                &["prime video", "primevideo", "amazon"][..]
            };
            if [403, 451].contains(&code) || contains_any(&body, blocked_markers) {
                unlock_result(
                    probe,
                    "blocked",
                    format!("{} 返回地区限制信号", probe.name),
                    Some(code),
                )
            } else if reachable && contains_any(&body, success_markers) {
                unlock_result(
                    probe,
                    "unlocked",
                    format!("{} 页面可访问，未发现地区限制", probe.name),
                    Some(code),
                )
            } else if reachable {
                unlock_result(
                    probe,
                    "warning",
                    format!("{} 可连接，但无法确认地区授权", probe.name),
                    Some(code),
                )
            } else {
                unlock_result(
                    probe,
                    "blocked",
                    format!("{} 返回 HTTP {code}", probe.name),
                    Some(code),
                )
            }
        }
        "youtube" => {
            let region = jsonish_string(&response.body, "gl").or_else(|| {
                response
                    .final_url
                    .split("gl=")
                    .nth(1)
                    .map(|value| value.chars().take(2).collect())
            });
            if code != 200 {
                unlock_result(
                    probe,
                    "blocked",
                    format!("YouTube Premium 页面返回 HTTP {code}"),
                    Some(code),
                )
            } else if region
                .as_deref()
                .is_none_or(|value| value.eq_ignore_ascii_case("CN"))
            {
                unlock_result(probe, "blocked", "YouTube 地区码为空或为 CN", Some(code))
            } else {
                unlock_result(
                    probe,
                    "unlocked",
                    format!("YouTube Premium 开放地区 {}", region.unwrap_or_default()),
                    Some(code),
                )
            }
        }
        "tiktok" => {
            let region = jsonish_string(&response.body, "region");
            if code == 200 && region.is_some() {
                unlock_result(
                    probe,
                    "unlocked",
                    format!("TikTok 分享接口可用，地区 {}", region.unwrap_or_default()),
                    Some(code),
                )
            } else {
                unlock_result(
                    probe,
                    "blocked",
                    format!("TikTok 分享接口没有返回地区信息（HTTP {code}）"),
                    Some(code),
                )
            }
        }
        "spotify" => {
            if code == 200
                && !contains_any(
                    &body,
                    &[
                        "not available in your country",
                        "spotify is currently not available",
                    ],
                )
            {
                unlock_result(probe, "unlocked", "Spotify 注册页可访问", Some(code))
            } else {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Spotify 返回地区限制信号或 HTTP {code}"),
                    Some(code),
                )
            }
        }
        "wikipedia" => {
            if code == 403 {
                unlock_result(probe, "blocked", "Wikipedia API 返回 403", Some(code))
            } else if contains_any(&body, &["\"blockid\"", "\"blockedby\""]) {
                unlock_result(
                    probe,
                    "partial",
                    "Wikipedia 可访问，但匿名编辑受限",
                    Some(code),
                )
            } else if reachable && contains_any(&body, &["\"userinfo\"", "\"id\":0", "\"anon\""]) {
                unlock_result(
                    probe,
                    "unlocked",
                    "Wikipedia API 可访问，未发现匿名编辑封禁",
                    Some(code),
                )
            } else {
                unlock_result(
                    probe,
                    "blocked",
                    format!("Wikipedia API 返回 HTTP {code}，访问受限"),
                    Some(code),
                )
            }
        }
        _ if reachable => unlock_result(
            probe,
            "unlocked",
            format!("服务可访问（HTTP {code}）"),
            Some(code),
        ),
        _ if [403, 451].contains(&code) => unlock_result(
            probe,
            "blocked",
            format!("服务返回 HTTP {code}"),
            Some(code),
        ),
        _ => unlock_result(
            probe,
            "warning",
            format!("服务返回 HTTP {code}，无法确认地区状态"),
            Some(code),
        ),
    }
}
