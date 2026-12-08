import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.ts';

describe('CampusMind Express API Endpoints', () => {
  const app = createApp();

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('GET /api/health returns operational status without exposing secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('campusmind-api');
    expect(JSON.stringify(res.body)).not.toContain('AIza');
  });

  it('POST /api/ai/analyze-issue validates and returns fallback triage when GEMINI_API_KEY is unset', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const res = await request(app).post('/api/ai/analyze-issue').send({
      title: 'Main corridor lighting outage on 3rd floor',
      description: 'All overhead LEDs in the east corridor went dark after breaker trip.',
      location: 'Engineering Block B',
      category: 'Electricity',
      urgency: 'High',
      affectedScope: 'Entire Floor',
      existingIssues: [],
    });

    expect(res.status).toBe(200);
    expect(res.body.analysisSource).toBe('fallback');
    expect(res.body.recommendedDepartment).toBe('Electrical Maintenance');
    expect(res.body.priority).toBe('High');
    expect(res.body.priorityScore).toBeGreaterThanOrEqual(52);
  });

  it('POST /api/ai/analyze-issue rejects empty fields, short description, and invalid attachment mime type', async () => {
    const emptyRes = await request(app).post('/api/ai/analyze-issue').send({
      title: '',
      description: '',
      location: '',
      category: 'Infrastructure',
      urgency: 'Medium',
    });
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.error).toBe('Validation failed');

    const badMimeRes = await request(app)
      .post('/api/ai/analyze-issue')
      .send({
        title: 'Valid title for test',
        description: 'Valid detailed description exceeding fifteen characters.',
        location: 'Central Library',
        category: 'Infrastructure',
        urgency: 'Low',
        imageAttachment: {
          fileName: 'xss.svg',
          mimeType: 'image/svg+xml',
          base64Data: 'PHN2Zz48L3N2Zz4=',
        },
      });
    expect(badMimeRes.status).toBe(400);
  });

  it('POST /api/issues/validate-transition enforces resolution notes and closed state lock', async () => {
    const missingNotes = await request(app)
      .post('/api/issues/validate-transition')
      .send({
        currentStatus: 'In Progress',
        nextStatus: 'Resolved',
        assignedDepartment: 'IT Support',
        resolutionNotes: '',
      });
    expect(missingNotes.status).toBe(400);

    const closedSkip = await request(app)
      .post('/api/issues/validate-transition')
      .send({
        currentStatus: 'Closed',
        nextStatus: 'In Progress',
        assignedDepartment: 'IT Support',
        resolutionNotes: 'Reopening directly',
      });
    expect(closedSkip.status).toBe(400);

    const closedEditBlocked = await request(app)
      .post('/api/issues/validate-transition')
      .send({
        currentStatus: 'Closed',
        nextStatus: 'Closed',
        assignedDepartment: 'IT Support',
        resolutionNotes: 'Attempting silent edit on closed issue.',
      });
    expect(closedEditBlocked.status).toBe(400);

    const validResolve = await request(app)
      .post('/api/issues/validate-transition')
      .send({
        currentStatus: 'In Progress',
        nextStatus: 'Resolved',
        assignedDepartment: 'IT Support',
        resolutionNotes: 'Replaced faulty network switch SFP uplink.',
      });
    expect(validResolve.status).toBe(200);
    expect(validResolve.body.valid).toBe(true);
  });

  it('POST /api/assistant/query returns grounded fallback insights and rejects empty questions', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const badRes = await request(app).post('/api/assistant/query').send({
      question: 'hi',
      issues: [],
    });
    expect(badRes.status).toBe(400);

    const okRes = await request(app)
      .post('/api/assistant/query')
      .send({
        question: 'Which campus location has the most reports?',
        issues: [
          {
            id: 'iss_1',
            title: 'Wi-Fi drop',
            location: 'Central Library',
            category: 'Internet and Wi-Fi',
            priority: 'High',
            priorityScore: 66,
            status: 'Assigned',
            assignedDepartment: 'IT Support',
            dataOrigin: 'user',
            createdAt: '2026-12-07T10:00:00Z',
          },
        ],
      });
    expect(okRes.status).toBe(200);
    expect(okRes.body.answer).toContain('Central Library');
    expect(okRes.body.source).toBe('fallback');
    expect(okRes.headers['cache-control']).toBe('no-store');
  });

  it('returns clean 400/404 responses for malformed JSON, invalid base64 attachments, and unknown routes', async () => {
    const malformed = await request(app)
      .post('/api/ai/analyze-issue')
      .set('Content-Type', 'application/json')
      .send('{broken-json');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error).toContain('Malformed JSON');

    const badBase64 = await request(app)
      .post('/api/ai/analyze-issue')
      .send({
        title: 'Valid title for base64 check',
        description: 'Valid description exceeding fifteen characters.',
        location: 'Central Library',
        category: 'Infrastructure',
        urgency: 'Low',
        imageAttachment: {
          fileName: 'photo.png',
          mimeType: 'image/png',
          base64Data: '***not-valid-base64***',
        },
      });
    expect(badBase64.status).toBe(400);

    const notFound = await request(app).get('/api/does-not-exist');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error).toBe('API endpoint not found.');
  });

  it('sets hardened security headers and masks internal 500 exceptions cleanly', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const prodApp = createApp();

    const healthRes = await request(prodApp).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers['x-powered-by']).toBeUndefined();
    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
    expect(healthRes.headers['permissions-policy']).toBe(
      'camera=(), microphone=(), geolocation=()'
    );
    expect(healthRes.headers['content-security-policy']).toContain("script-src 'self'");
    expect(healthRes.headers['content-security-policy']).toContain('frame-ancestors *');

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { errorHandler } = await import('../server/middleware/errorHandler.ts');
    let statusCode = 0;
    let body: unknown;
    errorHandler(
      new Error('SENSITIVE_DB_CONNECTION_STRING_LEAK'),
      {} as never,
      {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(payload: unknown) {
          body = payload;
          return this;
        },
      } as never,
      vi.fn()
    );
    expect(statusCode).toBe(500);
    expect(JSON.stringify(body)).not.toContain('SENSITIVE_DB_CONNECTION_STRING_LEAK');
    expect(body).toEqual({
      error: 'An internal server error occurred while processing the request.',
    });
    consoleSpy.mockRestore();
  });

  it('blocks cross-origin mutations with 403 while permitting same-origin requests', async () => {
    const blockedRes = await request(app)
      .post('/api/issues/validate-transition')
      .set('Host', 'localhost:3000')
      .set('Origin', 'https://evil.example')
      .send({
        currentStatus: 'In Progress',
        nextStatus: 'Resolved',
        assignedDepartment: 'IT Support',
        resolutionNotes: 'Attempted cross-site transition.',
      });
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error).toContain('Cross-origin');

    const allowedRes = await request(app)
      .post('/api/issues/validate-transition')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({
        currentStatus: 'In Progress',
        nextStatus: 'Resolved',
        assignedDepartment: 'IT Support',
        resolutionNotes: 'Same-origin verified resolution.',
      });
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.valid).toBe(true);
  });

  it('rejects spoofed image mime bytes and accepts valid PNG headers on analyze-issue', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const fakePngBase64 = Buffer.from('<svg><script>alert(1)</script></svg>', 'utf-8').toString(
      'base64'
    );

    const rejected = await request(app)
      .post('/api/ai/analyze-issue')
      .send({
        title: 'Corridor panel inspection',
        description: 'Detailed inspection of corridor distribution panel.',
        location: 'Engineering Block B',
        category: 'Electricity',
        urgency: 'Medium',
        imageAttachment: {
          fileName: 'spoof.png',
          mimeType: 'image/png',
          base64Data: fakePngBase64,
        },
      });
    expect(rejected.status).toBe(400);
    expect(rejected.body.error).toBe('Validation failed');

    const realPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const accepted = await request(app)
      .post('/api/ai/analyze-issue')
      .send({
        title: 'Corridor panel inspection',
        description: 'Detailed inspection of corridor distribution panel.',
        location: 'Engineering Block B',
        category: 'Electricity',
        urgency: 'Medium',
        imageAttachment: {
          fileName: 'panel.png',
          mimeType: 'image/png',
          base64Data: realPngBase64,
        },
      });
    expect(accepted.status).toBe(200);
    expect(accepted.body.recommendedDepartment).toBe('Electrical Maintenance');
  });

  it('enforces linkedDuplicateId requirement and prevents self-linking on validate-transition', async () => {
    const missingLink = await request(app)
      .post('/api/issues/validate-transition')
      .send({
        issueId: 'iss_101',
        currentStatus: 'Assigned',
        nextStatus: 'Under Review',
        assignedDepartment: 'IT Support',
        resolutionNotes: 'Linking duplicate ticket',
        duplicateReviewStatus: 'linked_duplicate',
      });
    expect(missingLink.status).toBe(400);

    const selfLink = await request(app)
      .post('/api/issues/validate-transition')
      .send({
        issueId: 'iss_101',
        currentStatus: 'Assigned',
        nextStatus: 'Under Review',
        assignedDepartment: 'IT Support',
        resolutionNotes: 'Attempted self-link',
        duplicateReviewStatus: 'linked_duplicate',
        linkedDuplicateId: 'iss_101',
      });
    expect(selfLink.status).toBe(400);
  });

  it('validates JPEG and WebP magic bytes and respects APP_URL origin allowlist', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('APP_URL', 'https://campusmind.example.edu');

    const validJpegBase64 = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]).toString('base64');
    const validWebpBase64 = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]).toString('base64');
    const spoofedJpegBase64 = Buffer.from('NOT_A_JPEG_IMAGE_PAYLOAD', 'utf-8').toString('base64');

    const jpegOk = await request(app).post('/api/ai/analyze-issue').send({
      title: 'Broken laboratory lamp',
      description: 'Flickering bench lamp above station 4 in chemistry lab.',
      location: 'Science & Research Lab',
      category: 'Laboratory',
      urgency: 'Low',
      imageAttachment: {
        fileName: 'lamp.jpg',
        mimeType: 'image/jpeg',
        base64Data: validJpegBase64,
      },
    });
    expect(jpegOk.status).toBe(200);

    const webpOk = await request(app).post('/api/ai/analyze-issue').send({
      title: 'Broken laboratory lamp',
      description: 'Flickering bench lamp above station 4 in chemistry lab.',
      location: 'Science & Research Lab',
      category: 'Laboratory',
      urgency: 'Low',
      imageAttachment: {
        fileName: 'lamp.webp',
        mimeType: 'image/webp',
        base64Data: validWebpBase64,
      },
    });
    expect(webpOk.status).toBe(200);

    const spoofedJpeg = await request(app).post('/api/ai/analyze-issue').send({
      title: 'Broken laboratory lamp',
      description: 'Flickering bench lamp above station 4 in chemistry lab.',
      location: 'Science & Research Lab',
      category: 'Laboratory',
      urgency: 'Low',
      imageAttachment: {
        fileName: 'fake.jpg',
        mimeType: 'image/jpeg',
        base64Data: spoofedJpegBase64,
      },
    });
    expect(spoofedJpeg.status).toBe(400);

    const allowedOriginRes = await request(app)
      .post('/api/assistant/query')
      .set('Host', 'internal-service:3000')
      .set('Origin', 'https://campusmind.example.edu')
      .send({
        question: 'Which issues are open?',
        issues: [],
      });
    expect(allowedOriginRes.status).toBe(200);

    const blockedOriginRes = await request(app)
      .post('/api/assistant/query')
      .set('Host', 'internal-service:3000')
      .set('Origin', 'https://attacker.example.com')
      .send({
        question: 'Which issues are open?',
        issues: [],
      });
    expect(blockedOriginRes.status).toBe(403);
  });
});

