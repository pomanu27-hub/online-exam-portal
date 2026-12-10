const localtunnel = require('localtunnel');
const https = require('https');

// Keep node event loop actively alive indefinitely
setInterval(() => {}, 1000 * 30);

function getPublicIp() {
  return new Promise((resolve) => {
    https.get('https://loca.lt/mytunnelpassword', (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve(data.trim()));
    }).on('error', () => resolve('103.136.204.34'));
  });
}

let activeTunnel = null;

async function startTunnel() {
  const ip = await getPublicIp();
  console.log('TUNNEL_PASSWORD:', ip);

  try {
    if (activeTunnel) {
      try { activeTunnel.close(); } catch {}
    }

    activeTunnel = await localtunnel({ port: 3000 });
    console.log('PUBLIC_URL:', activeTunnel.url);

    activeTunnel.on('close', () => {
      console.log('Tunnel connection closed. Reopening in 3 seconds...');
      setTimeout(startTunnel, 3000);
    });

    activeTunnel.on('error', (err) => {
      console.error('Tunnel error:', err.message);
      try { activeTunnel.close(); } catch {}
      setTimeout(startTunnel, 3000);
    });
  } catch (err) {
    console.error('Connection error:', err.message);
    setTimeout(startTunnel, 4000);
  }
}

startTunnel();
