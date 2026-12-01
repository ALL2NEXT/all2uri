use serde_json::{Value, json};

pub(super) fn config(
    port: u16,
    outbound: Option<Value>,
    endpoint: Option<Value>,
) -> Result<Value, String> {
    let outbound = outbound.ok_or_else(|| "当前节点没有可用的 Xray 配置".to_string())?;
    if endpoint.is_some() {
        return Err("Xray 测试不支持 sing-box endpoint".to_string());
    }
    Ok(json!({
        "log": { "loglevel": "error" },
        "inbounds": [{ "tag": "test-in", "listen": "127.0.0.1", "port": port, "protocol": "http", "settings": {} }],
        "outbounds": [outbound]
    }))
}
