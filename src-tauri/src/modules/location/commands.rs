use super::{
    geoip::load_geoip_database,
    service::{
        LookupMethod, RegionLookupCache, RegionLookupNode, RegionLookupResult, lookup_nodes,
    },
};
use std::{path::Path, sync::Arc};
use tauri::{Manager, path::BaseDirectory};

#[tauri::command]
pub(crate) async fn lookup_node_regions(
    app: tauri::AppHandle,
    nodes: Vec<RegionLookupNode>,
    lookup_method: String,
    geo_ip_database_path: Option<String>,
    concurrency: usize,
) -> Vec<RegionLookupResult> {
    let concurrency = concurrency.max(1);
    let method = match lookup_method.as_str() {
        "LOCAL_GEOIP" => LookupMethod::LocalGeoIp,
        "REMOTE_API" => LookupMethod::RemoteApi,
        _ => {
            return nodes
                .into_iter()
                .map(|node| RegionLookupResult {
                    id: node.id,
                    country_code: None,
                })
                .collect();
        }
    };

    let database = if matches!(method, LookupMethod::LocalGeoIp) {
        let selected_database = geo_ip_database_path
            .as_deref()
            .map(Path::new)
            .filter(|path| path.is_file())
            .and_then(load_geoip_database);
        let bundled_database = app
            .path()
            .resolve("resources/geoip.dat", BaseDirectory::Resource)
            .ok()
            .and_then(|path| load_geoip_database(&path));
        selected_database.or(bundled_database).map(Arc::new)
    } else {
        None
    };

    let cache = app.state::<RegionLookupCache>();
    lookup_nodes(nodes, method, database, concurrency, &cache).await
}
