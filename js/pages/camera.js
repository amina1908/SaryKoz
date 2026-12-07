/** "Камера" page: the same camera feed block as on the device page (see js/camera-feed.js). */
import { boot } from '../app.js';
import { mountCameraFeed } from '../camera-feed.js';

async function main() {
  await boot();
  mountCameraFeed(document.getElementById('camera-feed'));
}

main();
