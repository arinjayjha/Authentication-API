const BASE_URL = 'http://127.0.0.1:5001/api/auth';

const runTests = async () => {
  console.log('Starting Authentication API integration tests...');
  const testEmail = `test_${Date.now()}@example.com`;
  const testPassword = 'Password123!';
  const testName = 'Test User';

  let accessToken = '';
  let refreshToken = '';

  // Helper to assert conditions
  const assert = (condition, message) => {
    if (!condition) {
      throw new Error(`Assertion failed: ${message}`);
    }
    console.log(`[PASS] ${message}`);
  };

  // Helper to log test suite titles
  const suite = (name) => {
    console.log(`\n=== Running Suite: ${name} ===`);
  };

  try {
    // ----------------------------------------------------
    suite('Registration Tests');
    // ----------------------------------------------------

    // 1. Valid registration
    const regRes = await fetch(`${BASE_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: testName, email: testEmail, password: testPassword }),
    });
    const text = await regRes.text();
    let regData;
    try {
      regData = JSON.parse(text);
    } catch (e) {
      console.log('Failed to parse JSON. Response status was:', regRes.status);
      console.log('Failed to parse JSON. Response text was:', text);
      throw e;
    }
    assert(regRes.status === 201, `Status code is 201 Created (got ${regRes.status})`);
    assert(regData.success === true, 'Response success is true');
    assert(regData.accessToken, 'Access token is present');
    assert(regData.refreshToken, 'Refresh token is present');
    assert(regData.user.email === testEmail.toLowerCase(), 'Email matches');
    assert(!regData.user.password, 'Password field is not returned');

    // 2. Duplicate email registration
    const dupRes = await fetch(`${BASE_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: testName, email: testEmail, password: testPassword }),
    });
    const dupData = await dupRes.json();
    assert(dupRes.status === 400, 'Duplicate email returns 400');
    assert(dupData.success === false, 'Duplicate response success is false');

    // 3. Invalid email registration
    const invEmailRes = await fetch(`${BASE_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: testName, email: 'invalid-email', password: testPassword }),
    });
    assert(invEmailRes.status === 400, 'Invalid email returns 400');

    // 4. Short password registration
    const shortPwdRes = await fetch(`${BASE_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: testName, email: `new_${Date.now()}@example.com`, password: '123' }),
    });
    assert(shortPwdRes.status === 400, 'Short password (< 6 chars) returns 400');

    // ----------------------------------------------------
    suite('Login Tests');
    // ----------------------------------------------------

    // 1. Correct credentials login
    const loginRes = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    const loginData = await loginRes.json();
    assert(loginRes.status === 200, 'Valid login returns 200');
    assert(loginData.success === true, 'Login response success is true');
    assert(loginData.accessToken, 'Login returns access token');
    assert(loginData.refreshToken, 'Login returns refresh token');
    
    accessToken = loginData.accessToken;
    refreshToken = loginData.refreshToken;

    // 2. Wrong password login
    const wrongPwdRes = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'WrongPassword!' }),
    });
    const wrongPwdData = await wrongPwdRes.json();
    assert(wrongPwdRes.status === 401, 'Wrong password returns 401');
    assert(wrongPwdData.message === 'Invalid credentials', 'Error message is generic');

    // 3. Non-existing email login
    const nonExistRes = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nonexistent@example.com', password: testPassword }),
    });
    const nonExistData = await nonExistRes.json();
    assert(nonExistRes.status === 401, 'Nonexistent email returns 401');
    assert(nonExistData.message === 'Invalid credentials', 'Error message is generic (email existence hidden)');

    // ----------------------------------------------------
    suite('Protected User Endpoint (GET /me) Tests');
    // ----------------------------------------------------

    // 1. Request with no token
    const noTokRes = await fetch(`${BASE_URL}/me`);
    const noTokData = await noTokRes.json();
    assert(noTokRes.status === 401, 'No token returns 401');
    assert(noTokData.code === 'TOKEN_MISSING', 'Code is TOKEN_MISSING');

    // 2. Request with invalid token
    const invTokRes = await fetch(`${BASE_URL}/me`, {
      headers: { 'Authorization': 'Bearer invalid_token_here' }
    });
    const invTokData = await invTokRes.json();
    assert(invTokRes.status === 401, 'Invalid token returns 401');
    assert(invTokData.code === 'TOKEN_INVALID', 'Code is TOKEN_INVALID');

    // 3. Request with valid access token
    const meRes = await fetch(`${BASE_URL}/me`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    const meData = await meRes.json();
    assert(meRes.status === 200, 'Valid token returns 200');
    assert(meData.success === true, 'Response success is true');
    assert(meData.user.email === testEmail.toLowerCase(), 'Authenticated user data returned correctly');

    // ----------------------------------------------------
    suite('Refresh Token & Rotation Tests');
    // ----------------------------------------------------

    // 1. Refresh with missing token
    const noRefRes = await fetch(`${BASE_URL}/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert(noRefRes.status === 400, 'Missing refresh token returns 400');

    // 2. Valid refresh token rotation
    const refRes = await fetch(`${BASE_URL}/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const refData = await refRes.json();
    assert(refRes.status === 200, 'Valid refresh returns 200');
    assert(refData.accessToken, 'Returns new access token');
    assert(refData.refreshToken, 'Returns new rotated refresh token');

    const rotatedAccessToken = refData.accessToken;
    const rotatedRefreshToken = refData.refreshToken;

    // 3. Try to reuse the OLD refresh token (should trigger reuse detection)
    const reuseRes = await fetch(`${BASE_URL}/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const reuseData = await reuseRes.json();
    assert(reuseRes.status === 403, 'Old token reuse returns 403');
    assert(reuseData.code === 'REFRESH_TOKEN_REUSED', 'Code is REFRESH_TOKEN_REUSED');

    // 4. Verify that the NEW refresh token has also been revoked due to reuse detection
    const siblingRes = await fetch(`${BASE_URL}/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rotatedRefreshToken }),
    });
    assert(siblingRes.status === 401, 'Sibling token is also invalidated after reuse detection (returns 401)');

    // ----------------------------------------------------
    suite('Logout Tests');
    // ----------------------------------------------------

    // Let's login again to get fresh tokens
    const login2Res = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    const login2Data = await login2Res.json();
    const logoutToken = login2Data.refreshToken;

    // 1. Logout
    const logoutRes = await fetch(`${BASE_URL}/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: logoutToken }),
    });
    const logoutData = await logoutRes.json();
    assert(logoutRes.status === 200, 'Logout returns 200');
    assert(logoutData.success === true, 'Logout response success is true');

    // 2. Reuse logged out refresh token
    const reuseLogoutRes = await fetch(`${BASE_URL}/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: logoutToken }),
    });
    assert(reuseLogoutRes.status === 401, 'Logged out refresh token returns 401 on refresh');

    console.log('\n=======================================');
    console.log('ALL TESTS PASSED SUCCESSFULLY! 🎉');
    console.log('=======================================');
  } catch (error) {
    console.error('\n[FAIL] Test failed with error:', error);
    process.exit(1);
  }
};

runTests();
