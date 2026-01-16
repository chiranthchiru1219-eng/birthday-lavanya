const express = require('express');
const os = require('os');
const path = require('path');
const https = require('https');
const fs = require('fs');

const app = express();
// Use port from environment variable for deployment, or 3000 for local dev
const port = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// --- SSL Options for local HTTPS ---
const keyPath = path.join(__dirname, 'key.pem');
const certPath = path.join(__dirname, 'cert.pem');
const sslOptions = {
  key: null,
  cert: null
};

let useHttps = false;
if (!isProduction && fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  sslOptions.key = fs.readFileSync(keyPath);
  sslOptions.cert = fs.readFileSync(certPath);
  useHttps = true;
}

// In development, log all requests to help debug missing files
if (!isProduction) {
  app.use((req, res, next) => {
    console.log(`${new Date().toLocaleTimeString()} - ${req.method} ${req.url}`);
    next();
  });
}

// Serve static files from the current directory
app.use(express.static(__dirname));

// Redirect root to the main html file
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'lavanya.html'));
});

function startServer() {
  const protocol = useHttps ? 'https' : 'http';

  if (!isProduction) {
    const qrcode = require('qrcode-terminal');

    // Helper to get local IP address
    function getLocalIP() {
      const interfaces = os.networkInterfaces();
      for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
          if (iface.family === 'IPv4' && !iface.internal) {
            if (!name.toLowerCase().includes('vethernet') &&
                !name.toLowerCase().includes('wsl') &&
                !name.toLowerCase().includes('docker')) {
              return iface.address;
            }
          }
        }
      }
      return 'localhost';
    }

    const ip = getLocalIP();
    const url = `${protocol}://${ip}:${port}/lavanya.html`;

    console.log(`\nServer is in DEVELOPMENT mode.`);
    console.log(`Serving files from: ${__dirname}`);
    console.log(`Local:     ${protocol}://localhost:${port}/lavanya.html`);
    console.log(`Network:   ${url}`);

    if (useHttps) {
      console.log('\nRunning in HTTPS mode. You may need to accept the self-signed certificate in your browser.');
    } else {
      console.log('\nRunning in HTTP mode. For HTTPS, generate a self-signed certificate with:');
      console.log('openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 365 -nodes');
    }

    console.log(`\nScan the QR code to view on your phone (must be on the same Wi-Fi):`);
    qrcode.generate(url, { small: true });
  } else {
    console.log('Server is in PRODUCTION mode.');
  }
}

if (useHttps) {
  https.createServer(sslOptions, app).listen(port, () => {
    console.log(`HTTPS server is running on port ${port}`);
    startServer();
  });
} else {
  app.listen(port, () => {
    console.log(`HTTP server is running on port ${port}`);
    startServer();
  });
}