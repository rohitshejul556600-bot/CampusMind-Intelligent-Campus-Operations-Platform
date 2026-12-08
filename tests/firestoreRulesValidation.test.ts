import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  AnalyzeIssueRequestSchema,
  ValidateTransitionRequestSchema,
} from '../server/validators/issueSchemas.ts';

describe('Firestore Blueprint & Security Rules Alignment', () => {
  it('verifies firebase-blueprint.json and firestore.rules define all 5 collections and strict size guards', () => {
    const blueprintRaw = fs.readFileSync(
      path.resolve(process.cwd(), 'firebase-blueprint.json'),
      'utf-8'
    );
    const blueprint = JSON.parse(blueprintRaw);

    expect(Object.keys(blueprint.firestore)).toEqual([
      '/issues/{issueId}',
      '/departments/{departmentId}',
      '/issueHistory/{historyId}',
      '/notifications/{notificationId}',
      '/system/{docId}',
    ]);

    const rules = fs.readFileSync(
      path.resolve(process.cwd(), 'firestore.rules'),
      'utf-8'
    );

    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).toContain('match /issues/{issueId}');
    expect(rules).toContain('match /departments/{departmentId}');
    expect(rules).toContain('match /issueHistory/{historyId}');
    expect(rules).toContain('match /notifications/{notificationId}');
    expect(rules).toContain('match /system/{docId}');
    expect(rules).toContain('data.description.size() <= 2500');
    expect(rules).toContain('data.title.size() <= 140');
    expect(rules).toContain('incoming().updatedAt == request.time');
    expect(rules).toContain("incoming().dataOrigin == 'sample' && incoming().createdAt <= request.time");
    expect(rules).toContain("existing().actorLabel == 'Workspace Seeder'");
    expect(rules).toContain('allow update: if false;');
    expect(rules).toContain('function isValidDuplicateItem(item)');
    expect(rules).toContain('isValidDuplicateItem(listVal[1])');
    expect(rules).toContain('isValidDuplicateItem(listVal[4])');
    expect(rules).toContain('data.linkedDuplicateId != data.id');
    expect(rules).toContain("incoming().status in ['Resolved', 'Closed']");
    expect(rules).toContain("!('resolvedAt' in incoming())");
  });

  it('rejects oversized descriptions, invalid categories, spoofed image magic bytes, and self-duplicate links', () => {
    const longDescription = AnalyzeIssueRequestSchema.safeParse({
      title: 'Valid title',
      description: 'X'.repeat(3000),
      location: 'Central Library',
      category: 'Infrastructure',
      urgency: 'Medium',
    });
    expect(longDescription.success).toBe(false);

    const invalidCategory = AnalyzeIssueRequestSchema.safeParse({
      title: 'Valid title',
      description: 'Valid description exceeding minimum length.',
      location: 'Central Library',
      category: 'Hacking',
      urgency: 'Medium',
    });
    expect(invalidCategory.success).toBe(false);

    const spoofedImage = AnalyzeIssueRequestSchema.safeParse({
      title: 'Valid title for image check',
      description: 'Valid description exceeding minimum length.',
      location: 'Central Library',
      category: 'Infrastructure',
      urgency: 'Medium',
      imageAttachment: {
        fileName: 'payload.png',
        mimeType: 'image/png',
        base64Data: Buffer.from('not-a-real-png-header', 'utf-8').toString('base64'),
      },
    });
    expect(spoofedImage.success).toBe(false);

    const selfLink = ValidateTransitionRequestSchema.safeParse({
      issueId: 'iss_abc123',
      currentStatus: 'Assigned',
      nextStatus: 'Under Review',
      assignedDepartment: 'IT Support',
      resolutionNotes: 'Attempting self duplicate link',
      duplicateReviewStatus: 'linked_duplicate',
      linkedDuplicateId: 'iss_abc123',
    });
    expect(selfLink.success).toBe(false);
  });
});

