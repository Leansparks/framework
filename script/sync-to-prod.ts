import https from 'https';

const PROD_HOST = process.env.PROD_HOST || 'framework.medinnolab.com';
const ADMIN_EMAIL = process.env.SYNC_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.SYNC_ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Error: SYNC_ADMIN_EMAIL and SYNC_ADMIN_PASSWORD environment variables are required');
  process.exit(1);
}

function makeRequest(options: https.RequestOptions, body?: string): Promise<{ status: number; headers: any; body: string }> {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function syncData() {
  console.log('Logging in to production as super admin...');
  const loginRes = await makeRequest({
    hostname: PROD_HOST,
    port: 443,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }));
  
  if (loginRes.status !== 200) {
    console.log('Login failed:', loginRes.body);
    return;
  }
  
  // Parse all cookies properly
  const setCookies = loginRes.headers['set-cookie'] || [];
  const cookieString = setCookies.map((c: string) => c.split(';')[0]).join('; ');
  console.log('Login successful');
  
  console.log('Calling seed endpoint on production...');
  const seedRes = await makeRequest({
    hostname: PROD_HOST,
    port: 443,
    path: '/api/admin/seed-production-data',
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Cookie': cookieString
    }
  });
  
  console.log('Status:', seedRes.status);
  console.log('Result:', seedRes.body);
}

syncData().catch(console.error);
