# OSRM

The Lebanon routing graph (design 01 §9.1, 04 §3.1) is built by `tools/osrm/build.ts` in the `osrm-data`
workflow (B15); the compose service is `osrm` in `infra/compose/docker-compose.cousj.yml`. The host refresh
script (01 §9.1) arrives with the staging deploy (B16).
