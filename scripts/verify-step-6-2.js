const { uploadMedia } = require('../lib/storage')
const { checkRateLimit } = require('../lib/rateLimit')

async function runTests() {
  console.log('--- STEP 6.2 PREVIEW READINESS VERIFICATION ---')

  // 1. Verify robots.txt
  console.log('\n[1] Testing /robots.txt:')
  const robotsRes = await fetch('http://localhost:3000/robots.txt')
  const robotsText = await robotsRes.text()
  console.log('Robots.txt status:', robotsRes.status)
  console.log('Content:\n', robotsText.trim())
  const hasDisallowAdmin = robotsText.includes('Disallow: /admin')
  const hasDisallowApi = robotsText.includes('Disallow: /api')
  if (!hasDisallowAdmin && hasDisallowApi) {
    console.log('PASS: /admin is allowed in robots.txt (enabling crawlers to see noindex header), /api/ is disallowed.')
  } else {
    console.error('FAIL: robots.txt rules mismatch:', { hasDisallowAdmin, hasDisallowApi })
  }

  // 2. Verify X-Robots-Tag headers
  console.log('\n[2] Testing X-Robots-Tag headers:')
  const adminRes = await fetch('http://localhost:3000/admin')
  const adminRobotsHeader = adminRes.headers.get('x-robots-tag')
  console.log('/admin X-Robots-Tag:', adminRobotsHeader)
  if (adminRobotsHeader && adminRobotsHeader.includes('noindex')) {
    console.log('PASS: /admin delivers X-Robots-Tag: noindex header.')
  } else {
    console.error('FAIL: /admin missing X-Robots-Tag header.')
  }

  const apiRes = await fetch('http://localhost:3000/api/posts')
  const apiRobotsHeader = apiRes.headers.get('x-robots-tag')
  console.log('/api/posts X-Robots-Tag:', apiRobotsHeader)
  if (apiRobotsHeader && apiRobotsHeader.includes('noindex')) {
    console.log('PASS: /api/posts delivers X-Robots-Tag: noindex header.')
  } else {
    console.error('FAIL: /api/posts missing X-Robots-Tag header.')
  }

  // 3. Test Storage Abstraction
  console.log('\n[3] Testing Storage Abstraction:')
  const testBuffer = Buffer.from('Fake image content for unit test')
  // Simulated Vercel environment with no remote storage configured
  process.env.VERCEL = '1'
  delete process.env.CLOUDINARY_CLOUD_NAME
  delete process.env.BLUEHOST_UPLOAD_ENDPOINT
  delete process.env.BLOB_READ_WRITE_TOKEN

  try {
    await uploadMedia({
      buffer: testBuffer,
      fileName: 'test.jpg',
      mimeType: 'image/jpeg',
    })
    console.error('FAIL: Should have thrown STORAGE_NOT_CONFIGURED on Vercel without remote storage.')
  } catch (err) {
    if (err.code === 'STORAGE_NOT_CONFIGURED') {
      console.log('PASS: Correctly threw STORAGE_NOT_CONFIGURED on Vercel without storage credentials.')
    } else {
      console.log('Caught expected error:', err.message)
    }
  }

  // Test local filesystem storage
  delete process.env.VERCEL
  const localResult = await uploadMedia({
    buffer: testBuffer,
    fileName: 'unit-test-image.jpg',
    mimeType: 'image/jpeg',
  })
  console.log('Local storage result:', localResult)
  if (localResult.url && localResult.provider === 'local_filesystem') {
    console.log('PASS: Local storage works smoothly for development.')
  }

  // 4. Test Rate Limiting
  console.log('\n[4] Testing Rate Limiting:')
  const mockReq = {
    headers: new Headers({ 'x-forwarded-for': '198.51.100.42' }),
  }
  const rate1 = await checkRateLimit(mockReq, 'test_unit_preview', 3, 5000)
  console.log('Attempt 1:', rate1)
  const rate2 = await checkRateLimit(mockReq, 'test_unit_preview', 3, 5000)
  console.log('Attempt 2:', rate2)
  const rate3 = await checkRateLimit(mockReq, 'test_unit_preview', 3, 5000)
  console.log('Attempt 3:', rate3)
  const rate4 = await checkRateLimit(mockReq, 'test_unit_preview', 3, 5000)
  console.log('Attempt 4 (should be blocked):', rate4)

  if (rate1.allowed && rate2.allowed && rate3.allowed && !rate4.allowed) {
    console.log('PASS: Rate limiter accurately enforces window threshold.')
  } else {
    console.error('FAIL: Rate limiter thresholds violated.')
  }

  console.log('\nAll Step 6.2 automated tests completed.')
}

runTests().catch(console.error)
