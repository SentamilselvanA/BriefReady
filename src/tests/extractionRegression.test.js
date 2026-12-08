import { describe, it, expect } from 'vitest';
import { analyzeClientRequest } from '../services/analyzeRequest.js';
import { extractRequirements } from '../services/requirementExtractor.js';

function assertAllConfirmedVerified(analysis, rawText) {
  const confirmed = analysis.requirements.filter((r) => r.status === 'CONFIRMED');
  expect(analysis.truthGuardWarnings).toHaveLength(0);
  for (const item of confirmed) {
    expect(item.verified).toBe(true);
    expect(typeof item.quote).toBe('string');
    expect(Number.isInteger(item.start)).toBe(true);
    expect(Number.isInteger(item.end)).toBe(true);
    expect(rawText.slice(item.start, item.end)).toBe(item.quote);
  }
}

describe('Extraction & Classification Regression Suite', () => {
  it('Sample 1: Online clothing store extracts deliverables, features, tentative payment, mixed responsibility, approximate budget, date, and platforms', () => {
    const request =
      'Build an online clothing store for mobile phones and desktops. Customers should browse products, register, log in, add items to cart, search and filter products, and place orders. We may need online payments. Do not include live chat. I will provide product images, but I am not sure about the content. Budget is around ₹50,000 and ready by 15 January 2027.';

    const analysis = analyzeClientRequest(request);
    assertAllConfirmedVerified(analysis, request);

    const confirmedValues = analysis.requirements
      .filter((r) => r.status === 'CONFIRMED')
      .map((r) => r.value);

    expect(confirmedValues).toContain('Online clothing store');
    expect(confirmedValues).toContain('Platform: mobile phones and desktops');
    expect(confirmedValues).toContain('Browse / view items');
    expect(confirmedValues).toContain('User registration / sign-up');
    expect(confirmedValues).toContain('User login / authentication');
    expect(confirmedValues).toContain('Add / remove items from cart');
    expect(confirmedValues).toContain('Search and filtering');
    expect(confirmedValues).toContain('Place orders');
    expect(analysis.requirements.filter((r) => r.status === 'EXCLUDED').map((r) => r.value)).toContain(
      'Excluded: Chat / messaging'
    );
    expect(confirmedValues.some((v) => v.includes('Budget (approximate)') && v.includes('around ₹50,000'))).toBe(true);
    expect(confirmedValues.some((v) => v.startsWith('Client responsibility:') && v.includes('provide product images'))).toBe(true);

    // Tentative payment & uncertain content must be UNCLEAR, not CONFIRMED
    const unclear = analysis.requirements.filter((r) => r.status === 'UNCLEAR');
    expect(unclear.some((u) => /payment/i.test(u.quote))).toBe(true);
    expect(unclear.some((u) => /not sure about the content/i.test(u.quote))).toBe(true);
    expect(confirmedValues.some((v) => v === 'Payment / checkout')).toBe(false);

    // Budget, deadline, and platform must NOT be Missing
    const missingKeys = analysis.requirements
      .filter((r) => r.status === 'MISSING')
      .map((r) => r.decisionKey);
    expect(missingKeys).not.toContain('budget');
    expect(missingKeys).not.toContain('delivery_deadline');
    expect(missingKeys).not.toContain('platform_device');
    // Mixed responsibility keeps content ownership unresolved
    expect(missingKeys).toContain('content_ownership');

    // Brief contains only verified confirmed items and marks unresolved decisions To be confirmed
    expect(analysis.brief.confirmedDeliverables.length).toBeGreaterThanOrEqual(1);
    expect(analysis.brief.confirmedFeatures.some((f) => /Payment/i.test(f))).toBe(false);
    expect(analysis.brief.definitionOfCompletion).toBe('To be confirmed');
  });

  it('Sample 2: College management system handles multiple deliverables, numeric capacity, faculty uploads, negated parent login, and duration deadline', () => {
    const request =
      'Create a college management system with a separate web dashboard and student portal. Support at least 500 students. Students can view attendance and grades, and faculty members will upload attendance data and generate monthly reports. No parent login is required. Complete within 6 weeks.';

    const analysis = analyzeClientRequest(request);
    assertAllConfirmedVerified(analysis, request);

    const confirmed = analysis.requirements.filter((r) => r.status === 'CONFIRMED');
    const values = confirmed.map((c) => c.value);
    const excludedValues = analysis.requirements
      .filter((r) => r.status === 'EXCLUDED')
      .map((r) => r.value);

    expect(values).toContain('Management system');
    expect(values).toContain('Web dashboard');
    expect(values).toContain('Portal');
    expect(values.some((v) => v.includes('500 students'))).toBe(true);
    expect(values).toContain('Browse / view items');
    expect(values.some((v) => v.includes('Upload attendance data'))).toBe(true);
    expect(values).toContain('Generate reports');
    expect(excludedValues.some((v) => v.startsWith('Excluded:') && /Parent login/i.test(v))).toBe(true);
    expect(
      analysis.requirements.some(
        (r) =>
          r.status === 'CONFIRMED' &&
          r.type === 'Responsibility' &&
          r.subType === 'user_actor' &&
          /Faculty members will upload attendance data/i.test(r.quote)
      )
    ).toBe(true);
    expect(confirmed.some((c) => c.type === 'Date' && /6 weeks/i.test(c.quote))).toBe(true);

    // Parent login must NOT be a confirmed feature
    expect(confirmed.some((c) => c.type === 'Feature' && /parent login/i.test(c.value))).toBe(false);

    const missingKeys = analysis.requirements
      .filter((r) => r.status === 'MISSING')
      .map((r) => r.decisionKey);
    expect(missingKeys).not.toContain('delivery_deadline');
    expect(missingKeys).not.toContain('platform_device');
  });

  it('Sample 3: Food delivery application separates confirmed order tracking from tentative live tracking and keeps client responsibility accurate', () => {
    const request =
      'Build a food delivery application as an Android application and a separate web dashboard. Customers can browse restaurants, add items to cart, place orders, and track orders. Restaurant owners can manage menus and update order status. Live delivery tracking might be required, and we are considering adding payment integration. These features are not finalised yet. Our team will provide the food images and menu details.';

    const analysis = analyzeClientRequest(request);
    assertAllConfirmedVerified(analysis, request);

    const confirmed = analysis.requirements.filter((r) => r.status === 'CONFIRMED');
    const unclear = analysis.requirements.filter((r) => r.status === 'UNCLEAR');
    const confirmedValues = confirmed.map((c) => c.value);

    expect(confirmedValues).toContain('Food delivery application');
    expect(confirmedValues).toContain('Android application');
    expect(confirmedValues).toContain('Web dashboard');
    expect(confirmedValues).toContain('Browse / view items');
    expect(confirmedValues).toContain('Add / remove items from cart');
    expect(confirmedValues).toContain('Place orders');
    expect(confirmedValues).toContain('Track orders');
    expect(confirmedValues).toContain('Manage menus / menu items');
    expect(confirmedValues).toContain('Update order status');

    // Client responsibility must NOT be misclassified as developer responsibility
    expect(
      confirmedValues.some((v) => v.startsWith('Client responsibility:') && /food images and menu details/i.test(v))
    ).toBe(true);
    expect(confirmedValues.some((v) => v.startsWith('Developer responsibility:'))).toBe(false);

    // Tentative items stay UNCLEAR
    expect(unclear.some((u) => /Live delivery tracking/i.test(u.quote))).toBe(true);
    expect(unclear.some((u) => /payment integration/i.test(u.quote))).toBe(true);
    expect(confirmedValues).not.toContain('Live delivery tracking');
    expect(confirmedValues).not.toContain('Payment / checkout');
  });

  it('classifies all tentative and unfinalised phrasing variants as UNCLEAR, never CONFIRMED', () => {
    const text =
      'We may need online payments. Live tracking might be required. We are considering adding payment integration. Loyalty points and dark mode. These features are not finalised yet.';
    const items = extractRequirements(text);

    expect(items.filter((i) => i.status === 'CONFIRMED')).toHaveLength(0);
    const unclear = items.filter((i) => i.status === 'UNCLEAR');
    expect(unclear.length).toBeGreaterThanOrEqual(4);
    for (const u of unclear) {
      expect(text.slice(u.start, u.end)).toBe(u.quote);
    }
  });

  it('treats negated features as explicit exclusions rather than confirmed features', () => {
    const text =
      'Do not include online payment. No parent login is required. The system should not support online payments.';
    const items = extractRequirements(text);

    const confirmedFeatures = items.filter((i) => i.status === 'CONFIRMED' && i.type === 'Feature');
    expect(confirmedFeatures).toHaveLength(0);

    const exclusions = items.filter(
      (i) => i.status === 'EXCLUDED' && i.type === 'Constraint' && i.value.startsWith('Excluded:')
    );
    expect(exclusions.length).toBeGreaterThanOrEqual(2);
    for (const ex of exclusions) {
      expect(text.slice(ex.start, ex.end)).toBe(ex.quote);
      expect(ex.verified).toBe(false);
    }
  });

  it('extracts explicit dates, approximate budgets, and numeric capacity constraints without marking them Missing', () => {
    const text =
      'Build a portal. Budget is around ₹50,000. Ready by 15 January 2027. Support at least 500 students. Complete within 6 weeks.';
    const analysis = analyzeClientRequest(text);
    assertAllConfirmedVerified(analysis, text);

    const confirmed = analysis.requirements.filter((r) => r.status === 'CONFIRMED');
    expect(confirmed.some((c) => c.subType === 'budget' && c.value.includes('around ₹50,000'))).toBe(true);
    expect(confirmed.some((c) => c.type === 'Date' && c.quote.includes('15 January 2027'))).toBe(true);
    expect(confirmed.some((c) => c.type === 'Date' && c.quote.includes('6 weeks'))).toBe(true);
    expect(confirmed.some((c) => c.subType === 'capacity' && c.quote.includes('500 students'))).toBe(true);

    const missingKeys = analysis.requirements
      .filter((r) => r.status === 'MISSING')
      .map((r) => r.decisionKey);
    expect(missingKeys).not.toContain('budget');
    expect(missingKeys).not.toContain('delivery_deadline');
  });

  it('separates client, developer, and mixed uncertain responsibilities cleanly', () => {
    const text =
      'Our team will provide the food images and menu details. Faculty members will upload attendance data. You will write the homepage copy. I will provide product images, but I am not sure about the content.';
    const analysis = analyzeClientRequest(text);
    assertAllConfirmedVerified(analysis, text);

    const resps = analysis.requirements.filter(
      (r) => r.status === 'CONFIRMED' && r.type === 'Responsibility'
    );
    expect(resps.some((r) => r.subType === 'client_responsibility' && /food images/i.test(r.quote))).toBe(true);
    expect(resps.some((r) => r.subType === 'user_actor' && /Faculty members/i.test(r.quote))).toBe(true);
    expect(resps.some((r) => r.subType === 'developer_responsibility' && /write the homepage copy/i.test(r.quote))).toBe(true);
    expect(resps.some((r) => r.subType === 'client_responsibility' && /provide product images/i.test(r.quote))).toBe(true);

    // Ensure "not sure about the content" is flagged as UNCLEAR and not swallowed into Confirmed responsibility
    const confirmedProductImg = resps.find((r) => /provide product images/i.test(r.quote));
    expect(confirmedProductImg.quote).not.toMatch(/not sure/i);
    expect(
      analysis.requirements.some(
        (r) => r.status === 'UNCLEAR' && /not sure about the content/i.test(r.quote || '')
      )
    ).toBe(true);
  });

  it('extracts all 10 explicit feature types in one paragraph and keeps similar but distinct requirements separate', () => {
    const text =
      'Users can browse items, register, log in, search and filter products, add items to cart, place orders, and track orders. Admins can manage menus, update order status, upload data, and generate reports.';
    const analysis = analyzeClientRequest(text);
    assertAllConfirmedVerified(analysis, text);

    const featureValues = analysis.requirements
      .filter((r) => r.status === 'CONFIRMED' && r.type === 'Feature')
      .map((r) => r.value);

    expect(featureValues).toContain('Browse / view items');
    expect(featureValues).toContain('User registration / sign-up');
    expect(featureValues).toContain('User login / authentication');
    expect(featureValues).toContain('Search and filtering');
    expect(featureValues).toContain('Add / remove items from cart');
    expect(featureValues).toContain('Place orders');
    expect(featureValues).toContain('Track orders');
    expect(featureValues).toContain('Manage menus / menu items');
    expect(featureValues).toContain('Update order status');
    expect(featureValues).toContain('Upload data');
    expect(featureValues).toContain('Generate reports');
  });
});
