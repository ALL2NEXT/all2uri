use reqwest::{
    Client, Method,
    header::{ACCEPT, ACCEPT_LANGUAGE, LOCATION, SET_COOKIE, USER_AGENT},
};
pub(super) struct UnlockHttpResponse {
    pub(super) status_code: u16,
    pub(super) body: String,
    pub(super) final_url: String,
    pub(super) location: Option<String>,
    pub(super) set_cookies: Vec<String>,
}

const MAX_UNLOCK_BODY_BYTES: usize = 1_000_000;
const UNLOCK_USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const UNLOCK_ACCEPT: &str =
    "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7";

pub(super) async fn unlock_request(
    client: &Client,
    url: &str,
    method: Method,
    headers: &[(&str, &str)],
    body: Option<&str>,
) -> Result<UnlockHttpResponse, String> {
    let mut request = client
        .request(method, url)
        .header(USER_AGENT, UNLOCK_USER_AGENT)
        .header(ACCEPT, UNLOCK_ACCEPT)
        .header(ACCEPT_LANGUAGE, "en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7")
        .header("Cache-Control", "no-cache");
    for (name, value) in headers {
        request = request.header(*name, *value);
    }
    if let Some(body) = body {
        request = request.body(body.to_string());
    }

    let mut response = request.send().await.map_err(|error| error.to_string())?;
    let status_code = response.status().as_u16();
    let final_url = response.url().to_string();
    let location = response
        .headers()
        .get(LOCATION)
        .and_then(|value| value.to_str().ok())
        .map(str::to_string);
    let set_cookies = response
        .headers()
        .get_all(SET_COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok().map(str::to_string))
        .collect();
    let mut body = Vec::with_capacity(16_384);
    while let Some(chunk) = response.chunk().await.map_err(|error| error.to_string())? {
        let remaining = MAX_UNLOCK_BODY_BYTES.saturating_sub(body.len());
        if remaining == 0 {
            break;
        }
        let count = chunk.len().min(remaining);
        body.extend_from_slice(&chunk[..count]);
        if count < chunk.len() {
            break;
        }
    }
    Ok(UnlockHttpResponse {
        status_code,
        body: String::from_utf8_lossy(&body).into_owned(),
        final_url,
        location,
        set_cookies,
    })
}

pub(super) async fn get_unlock(client: &Client, url: &str) -> Result<UnlockHttpResponse, String> {
    unlock_request(client, url, Method::GET, &[], None).await
}

pub(super) async fn get_unlock_json(
    client: &Client,
    url: &str,
) -> Result<UnlockHttpResponse, String> {
    unlock_request(
        client,
        url,
        Method::GET,
        &[("Accept", "application/json")],
        None,
    )
    .await
}

pub(super) fn cookie_header(cookie_groups: &[String]) -> Option<String> {
    let mut cookies = std::collections::BTreeMap::<String, String>::new();
    for header in cookie_groups {
        for cookie in header.split(';').take(1) {
            let pair = cookie.trim();
            if let Some((name, _)) = pair.split_once('=')
                && !name.trim().is_empty()
            {
                cookies.insert(name.trim().to_string(), pair.to_string());
            }
        }
    }
    (!cookies.is_empty()).then(|| cookies.into_values().collect::<Vec<_>>().join("; "))
}
