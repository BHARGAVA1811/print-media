import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateElectronicBaseValue,
  calculateElectronicEntry,
  calculateElectronicOrderTotals,
  calculatePrintEntry,
  calculatePrintOrderTotals,
  calculatePrintPublisherColCM,
  formatTime12Hour,
  validateTelecastTimeRange,
} from '../src/utils/orderCalculationUtils.js';

describe('Print Media Order Calculation Engine', () => {
  it('computes column CM, base value, extra percentage, client value, publisher value, and margin', () => {
    const entry = calculatePrintEntry({
      width: 4,
      height: 15,
      clientRate: 1500,
      extraPercentage: 20,
      designCharges: 2500,
      publisherColumnCM: 60,
      publisherRate: 1450,
    });

    assert.equal(entry.totalColumnCM, 60);
    assert.equal(entry.baseValue, 90000);
    assert.equal(entry.extraAmount, 18000);
    assert.equal(entry.clientValue, 110500);
    assert.equal(entry.publisherValue, 87000);
    assert.equal(entry.estimatedGrossMargin, 23500);
  });

  it('guards cleanly against blank, NaN, Infinity, and negative inputs', () => {
    const entry = calculatePrintEntry({
      width: -5,
      height: 'abc',
      clientRate: Number.POSITIVE_INFINITY,
      extraPercentage: null,
      designCharges: undefined,
      publisherColumnCM: -10,
      publisherRate: NaN,
    });

    assert.equal(entry.totalColumnCM, 0);
    assert.equal(entry.baseValue, 0);
    assert.equal(entry.extraAmount, 0);
    assert.equal(entry.clientValue, 0);
    assert.equal(entry.publisherValue, 0);
    assert.equal(entry.estimatedGrossMargin, 0);
  });

  it('aggregates multiple Print entries and handles zero client value margin percent safely', () => {
    const zeroTotals = calculatePrintOrderTotals([]);
    assert.equal(zeroTotals.totalClientValue, 0);
    assert.equal(zeroTotals.estimatedMarginPercent, 0);

    const totals = calculatePrintOrderTotals([
      { width: 4, height: 10, clientRate: 1000, extraPercentage: 10, designCharges: 1000, publisherColumnCM: 40, publisherRate: 800 },
      { width: 2, height: 5, clientRate: 1000, extraPercentage: 0, designCharges: 0, publisherColumnCM: 10, publisherRate: 700 },
    ]);

    // Entry 1: 40*1000 = 40000 + 4000 + 1000 = 45000; pub = 32000
    // Entry 2: 10*1000 = 10000; pub = 7000
    assert.equal(totals.totalEntries, 2);
    assert.equal(totals.totalBaseValue, 50000);
    assert.equal(totals.totalExtraCharges, 4000);
    assert.equal(totals.totalDesignCharges, 1000);
    assert.equal(totals.totalClientValue, 55000);
    assert.equal(totals.totalPublisherValue, 39000);
    assert.equal(totals.estimatedGrossMargin, 16000);
    assert.equal(totals.estimatedMarginPercent, 29.09);
  });
});

describe('Electronic Media Order Calculation Engine', () => {
  it('supports Per Second, Per 10 Seconds, and Per Spot independently for Client and Media Company', () => {
    assert.equal(calculateElectronicBaseValue(30, 1200, 'Per Second'), 36000);
    assert.equal(calculateElectronicBaseValue(30, 32000, 'Per 10 Seconds'), 96000);
    assert.equal(calculateElectronicBaseValue(30, 42000, 'Per Spot'), 42000);

    const entry = calculateElectronicEntry({
      durationSeconds: 30,
      clientRateBasis: 'Per 10 Seconds',
      clientRate: 32000,
      designCharges: 2000,
      mediaCompanyDurationSeconds: 25,
      mediaCompanyRateBasis: 'Per Second',
      mediaCompanyRate: 2500,
    });

    assert.equal(entry.baseValue, 96000);
    assert.equal(entry.clientValue, 98000);
    assert.equal(entry.mediaCompanyValue, 62500);
    assert.equal(entry.estimatedGrossMargin, 35500);
  });

  it('aggregates multiple Electronic telecast entries and formats times', () => {
    const totals = calculateElectronicOrderTotals([
      { durationSeconds: 20, clientRateBasis: 'Per Second', clientRate: 2000, designCharges: 1000, mediaCompanyDurationSeconds: 20, mediaCompanyRateBasis: 'Per Second', mediaCompanyRate: 1500 },
      { durationSeconds: 15, clientRateBasis: 'Per Spot', clientRate: 30000, designCharges: 0, mediaCompanyDurationSeconds: 15, mediaCompanyRateBasis: 'Per Spot', mediaCompanyRate: 24000 },
    ]);

    assert.equal(totals.totalEntries, 2);
    assert.equal(totals.totalClientDuration, 35);
    assert.equal(totals.totalMediaCompanyDuration, 35);
    assert.equal(totals.totalBaseValue, 70000);
    assert.equal(totals.totalDesignCharges, 1000);
    assert.equal(totals.totalClientValue, 71000);
    assert.equal(totals.totalMediaCompanyValue, 54000);
    assert.equal(totals.estimatedGrossMargin, 17000);
    assert.equal(formatTime12Hour('20:30'), '08:30 PM');
    assert.equal(formatTime12Hour('00:05'), '12:05 AM');
  });

  it('validates telecast time windows (standard and overnight) and Print publisher dimensions', () => {
    assert.equal(validateTelecastTimeRange('19:00', '20:00', false), '');
    assert.notEqual(validateTelecastTimeRange('23:00', '01:00', false), '');
    assert.equal(validateTelecastTimeRange('23:00', '01:00', true), '');
    assert.equal(
      calculatePrintPublisherColCM({ publisherWidth: 4, publisherHeight: 15, publisherColumnCM: 50 }),
      60
    );
    assert.equal(
      calculatePrintPublisherColCM({ publisherWidth: 0, publisherHeight: 0, publisherColumnCM: 45 }),
      45
    );
  });
});
