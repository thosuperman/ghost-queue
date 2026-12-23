# Deployment

The public demo is https://ghostqueue.hayaix.tech, and its crowd screen is https://ghostqueue.hayaix.tech/board.html. It is static files only. Each browser keeps its own queue, so visitors do not see each other's gifts; at a booth, everyone plays in the same browser.

It runs on the existing Dry Run demo server, as a separate nginx site with its own certificate, files (`/srv/ghostqueue`) and logs.

| Task | Command |
| --- | --- |
| Publish a new version | `deploy/deploy.sh` (builds, uploads, switches, checks, and rolls back if the check fails) |
| Go back one version | `deploy/deploy.sh --rollback` |
| Set the site up again on a server | Point the `ghostqueue` A record at it, copy `deploy/` there, then `sudo bash setup.sh` |

The certificate renews automatically.

**Taking it down after judging:** remove `/etc/nginx/sites-enabled/ghostqueue.conf` and reload nginx, run `sudo certbot delete --cert-name ghostqueue.hayaix.tech`, delete `/srv/ghostqueue`, and delete the `ghostqueue.hayaix.tech` A record. Deleting the Dry Run server also takes this site down.
