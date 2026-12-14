import assert from 'node:assert/strict';
import {
  DangerDetector,
  buildEmergencySmsMessage,
  generateSimulatedReading,
  rankNearestClinics,
} from './dangerDetector';
import { DEFAULT_THRESHOLDS, RegisteredClinic } from '../types';

function runTests() {
  // 1. Normal resting reading stays normal
  {
    const detector = new DangerDetector();
    const normal = generateSimulatedReading('normal_rest', 1000);
    const res = detector.evaluate(normal, DEFAULT_THRESHOLDS);
    assert.equal(res.status, 'normal');
  }

  // 2. High heart rate during exercise is ignored
  {
    const detector = new DangerDetector();
    const exercise = generateSimulatedReading('exercise_high_hr', 2000);
    const res = detector.evaluate(exercise, DEFAULT_THRESHOLDS);
    assert.equal(res.status, 'normal');
    if (res.status === 'normal') {
      assert.ok(res.note.includes('Exercising'));
    }
  }

  // 3. Persistence recheck prevents single-spike false alarm
  {
    const detector = new DangerDetector();
    const lowSpo2 = generateSimulatedReading('low_spo2', 3000);
    const first = detector.evaluate(lowSpo2, DEFAULT_THRESHOLDS);
    assert.equal(first.status, 'pending_recheck');
    if (first.status === 'pending_recheck') {
      assert.equal(first.consecutiveCount, 1);
      assert.equal(first.requiredCount, 2);
    }

    const second = detector.evaluate(lowSpo2, DEFAULT_THRESHOLDS);
    assert.equal(second.status, 'danger_confirmed');
  }

  // 4. Normal reading resets consecutive abnormal counter
  {
    const detector = new DangerDetector();
    const highBp = generateSimulatedReading('high_bp', 4000);
    const normal = generateSimulatedReading('normal_rest', 4500);
    assert.equal(detector.evaluate(highBp, DEFAULT_THRESHOLDS).status, 'pending_recheck');
    assert.equal(detector.evaluate(normal, DEFAULT_THRESHOLDS).status, 'normal');
    assert.equal(detector.evaluate(highBp, DEFAULT_THRESHOLDS).status, 'pending_recheck');
  }

  // 5. Fall event triggers immediate confirmation
  {
    const detector = new DangerDetector();
    const fall = generateSimulatedReading('fall_event', 5000);
    const res = detector.evaluate(fall, DEFAULT_THRESHOLDS);
    assert.equal(res.status, 'danger_confirmed');
  }

  // 6. SMS body & clinic distance ranking
  {
    const reading = generateSimulatedReading('low_spo2', 6000);
    const sms = buildEmergencySmsMessage({
      profile: {
        fullName: 'Amina Patel',
        age: 22,
        bloodGroup: 'O+',
        medicalConditions: 'Asthma',
        medications: 'Inhaler',
        emergencyNumber: '911',
      },
      reason: 'Low SpO2',
      reading,
      latitude: 37.7749,
      longitude: -122.4194,
      timestampMs: 1735689600000,
    });
    assert.ok(sms.includes('Amina Patel'));
    assert.ok(sms.includes('SpO2: 85%'));
    assert.ok(sms.includes('https://maps.google.com/?q=37.77490,-122.41940'));

    const clinics: RegisteredClinic[] = [
      {
        id: 'far',
        ownerUid: 'u1',
        name: 'Far Clinic',
        address: 'Far',
        phone: '111',
        latitude: 37.8715,
        longitude: -122.273,
        isActive: true,
        staffUids: ['u1'],
      },
      {
        id: 'near',
        ownerUid: 'u1',
        name: 'Near Clinic',
        address: 'Near',
        phone: '222',
        latitude: 37.776,
        longitude: -122.418,
        isActive: true,
        staffUids: ['u1'],
      },
    ];
    const ranked = rankNearestClinics(clinics, 37.7749, -122.4194);
    assert.equal(ranked[0].id, 'near');
  }

  console.log('All PulseGuard danger detection & emergency dispatch tests passed!');
}

runTests();
