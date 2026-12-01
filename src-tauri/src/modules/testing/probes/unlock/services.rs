use super::{
    UnlockProbe,
    classification::{
        classify_unlock, contains_any, json_bool, json_string, jsonish_string, trace_region,
        unlock_error, unlock_result,
    },
    http::{UnlockHttpResponse, cookie_header, get_unlock, get_unlock_json, unlock_request},
};
use crate::modules::testing::model::UnlockResult;
use reqwest::{Client, Method};
use std::time::{SystemTime, UNIX_EPOCH};

fn append_trace_region(result: &mut UnlockResult, trace: Option<&UnlockHttpResponse>) {
    if result.state == "unlocked"
        && let Some(region) = trace.and_then(|value| trace_region(&value.body))
    {
        result.detail.push_str(&format!("；出口地区 {region}"));
    }
}

pub(super) async fn probe_unlock(client: Client, probe: &'static UnlockProbe) -> UnlockResult {
    let result: Result<UnlockResult, String> = async {
        match probe.id {
        "chatgpt" => {
            // 同时检查 ChatGPT 网页风控、OpenAI 地区合规接口和 IP 风控接口。
            let web = get_unlock(&client, probe.url).await;
            let compliance = unlock_request(
                &client,
                "https://api.openai.com/compliance/cookie_requirements",
                Method::GET,
                &[
                    ("Authorization", "Bearer null"),
                    ("Content-Type", "application/json"),
                    ("Origin", "https://platform.openai.com"),
                    ("Referer", "https://platform.openai.com/"),
                    ("Accept", "application/json"),
                ],
                None,
            ).await;
            let ios = get_unlock(&client, "https://ios.chat.openai.com/").await;
            match (web, compliance, ios) {
                (Ok(web), Ok(compliance), Ok(ios)) => {
                    let country_blocked = contains_any(&compliance.body, &["unsupported_country"]);
                    let vpn_flag = json_bool(&ios.body, "vpn");
                    let vpn_blocked = vpn_flag.unwrap_or(false)
                        || ios.body.to_ascii_lowercase().contains("\"vpn\":true");
                    let ip_risk = if vpn_blocked {
                        Some("high".to_string())
                    } else {
                        vpn_flag.map(|_| "low".to_string())
                    };
                    let challenge = [403, 429, 451].contains(&web.status_code)
                        || contains_any(&web.body, &["cf-mitigated", "attention required", "error code: 1020", "just a moment", "cloudflare ray id"]);
                    let mobile_available = (200..300).contains(&ios.status_code)
                        && contains_any(&ios.body, &["status", "ok", "normal", "maintenance"]);
                    let web_available = (200..400).contains(&web.status_code) && !challenge;
                    let state = if country_blocked || vpn_blocked || (!web_available && !mobile_available) {
                        "blocked"
                    } else if !web_available && mobile_available {
                        "partial"
                    } else {
                        "unlocked"
                    };
                    let detail = if country_blocked && vpn_blocked {
                        "OpenAI 地区接口与 IP 风控接口均返回限制信号"
                    } else if country_blocked {
                        "OpenAI 接口返回 unsupported_country"
                    } else if vpn_blocked {
                        "OpenAI iOS 接口将出口 IP 识别为 VPN 或代理"
                    } else if state == "partial" {
                        "网页端触发验证，但 OpenAI App/API 状态接口可访问"
                    } else if challenge {
                        "ChatGPT 网页端触发 Cloudflare 或风控验证"
                    } else {
                        "ChatGPT 网页端可访问，OpenAI 地区与 IP 检查未返回限制信号"
                    };
                    let mut result = unlock_result(probe, state, detail, Some(web.status_code));
                    result.ip_risk = ip_risk;
                    Ok(result)
                }
                (Err(error), _, _) | (_, Err(error), _) | (_, _, Err(error)) => Err(error),
            }
        }
        "claude" => {
            let page = get_unlock(&client, probe.url).await?;
            let trace = get_unlock(&client, "https://claude.ai/cdn-cgi/trace").await.ok();
            let mut result = classify_unlock(probe, &page);
            append_trace_region(&mut result, trace.as_ref());
            Ok(result)
        }
        "perplexity" => {
            let api = unlock_request(
                &client,
                probe.url,
                Method::POST,
                &[("Content-Type", "application/json"), ("Accept", "application/json")],
                Some("{}"),
            ).await?;
            let trace = get_unlock(&client, "https://www.perplexity.ai/cdn-cgi/trace").await.ok();
            let mut result = classify_unlock(probe, &api);
            append_trace_region(&mut result, trace.as_ref());
            Ok(result)
        }
        "sora" => {
            let api = get_unlock_json(&client, probe.url).await?;
            let trace = get_unlock(&client, "https://chat.openai.com/cdn-cgi/trace").await.ok();
            let mut result = classify_unlock(probe, &api);
            append_trace_region(&mut result, trace.as_ref());
            Ok(result)
        }
        "llama" | "bilibili" | "wikipedia" => {
            let url = if probe.id == "bilibili" {
                let session = SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_nanos();
                format!("{}&session={session}", probe.url)
            } else {
                probe.url.to_string()
            };
            get_unlock_json(&client, &url).await.map(|response| classify_unlock(probe, &response))
        }
        "netflix" => {
            // 非自制标题与自制标题分别探测，用于区分完整可用和仅自制内容可用。
            let licensed = get_unlock(&client, probe.url).await?;
            let original = get_unlock(&client, "https://www.netflix.com/title/80057281").await.ok();
            let licensed_unavailable = contains_any(&licensed.body, &["oh no!"]) || !(200..400).contains(&licensed.status_code);
            let original_unavailable = original.as_ref().is_none_or(|value| {
                contains_any(&value.body, &["oh no!"]) || !(200..400).contains(&value.status_code)
            });
            let region = json_string(&licensed.body, &["requestCountry", "id"])
                .or_else(|| jsonish_string(&licensed.body, "geolocation_country"));
            let result = if !licensed_unavailable {
                let suffix = region.map(|value| format!("；地区 {value}")).unwrap_or_default();
                unlock_result(probe, "unlocked", format!("Netflix 非自制内容可访问{suffix}"), Some(licensed.status_code))
            } else if !original_unavailable {
                unlock_result(probe, "partial", "仅支持 Netflix 自制内容，非自制版权内容受限", original.as_ref().map(|value| value.status_code))
            } else {
                unlock_result(probe, "blocked", "Netflix 自制及非自制标题均不可用", Some(licensed.status_code))
            };
            Ok(result)
        }
        "dazn" => {
            let response = unlock_request(
                &client,
                probe.url,
                Method::POST,
                &[("Content-Type", "application/json"), ("Accept", "application/json")],
                Some(r#"{"LandingPageKey":"generic","Languages":"en","Platform":"web","Version":"2"}"#),
            ).await?;
            Ok(classify_unlock(probe, &response))
        }
        "bahamut" => {
            // 按设备 ID、播放令牌和页面 Cookie 顺序验证动画播放授权。
            let device = get_unlock(&client, "https://ani.gamer.com.tw/ajax/getdeviceid.php").await?;
            let device_id = json_string(&device.body, &["deviceid"]);
            let Some(device_id) = device_id.filter(|value| !value.is_empty()) else {
                return Ok(unlock_result(probe, "blocked", "動畫瘋設備接口沒有返回 deviceid", Some(device.status_code)));
            };
            let device_cookie = cookie_header(&device.set_cookies);
            let encoded_device = url::form_urlencoded::byte_serialize(device_id.as_bytes()).collect::<String>();
            let token_headers = device_cookie.as_deref().map(|cookie| vec![("Cookie", cookie)]).unwrap_or_default();
            let token = unlock_request(
                &client,
                &format!("https://ani.gamer.com.tw/ajax/token.php?adID=89422&sn=37783&device={encoded_device}"),
                Method::GET,
                &token_headers,
                None,
            ).await?;
            if !token.body.to_ascii_lowercase().contains("animesn") {
                return Ok(unlock_result(probe, "blocked", "動畫瘋令牌接口沒有返回 animeSn", Some(token.status_code)));
            }
            let home_cookie = cookie_header(&[device.set_cookies.clone(), token.set_cookies.clone()].concat());
            let home_headers = home_cookie.as_deref().map(|cookie| vec![("Cookie", cookie)]).unwrap_or_default();
            let home = unlock_request(&client, probe.url, Method::GET, &home_headers, None).await.ok();
            let region = home.as_ref().and_then(|response| {
                let marker = "data-geo=\"";
                let start = response.body.to_ascii_lowercase().find(marker)? + marker.len();
                let rest = response.body.get(start..)?;
                Some(rest.get(..rest.find('"')?)?.to_string())
            }).filter(|value| !value.is_empty()).unwrap_or_else(|| "TW".to_string());
            Ok(unlock_result(probe, "unlocked", format!("巴哈姆特动画播放令牌可用；地区 {region}"), Some(token.status_code)))
        }
        _ => get_unlock(&client, probe.url).await.map(|response| classify_unlock(probe, &response)),
        }
    }.await;

    result.unwrap_or_else(|error| unlock_error(probe, error))
}
