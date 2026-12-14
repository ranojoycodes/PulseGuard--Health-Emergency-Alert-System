package com.pulseguard.phone

import com.pulseguard.phone.logic.DangerDetector
import com.pulseguard.phone.logic.EmergencyCoordinator
import com.pulseguard.phone.logic.EvaluationOutcome
import com.pulseguard.phone.model.ActivityState
import com.pulseguard.phone.model.AlertStatus
import com.pulseguard.phone.model.EmergencyAlertRecord
import com.pulseguard.phone.model.GeoLocation
import com.pulseguard.phone.model.HealthProfile
import com.pulseguard.phone.model.RegisteredClinic
import com.pulseguard.phone.model.ThresholdConfig
import com.pulseguard.phone.model.VitalReading
import com.pulseguard.phone.model.VitalType
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DangerDetectorTest {

    @Test
    fun normalRestingVitalsStayNormal() {
        val detector = DangerDetector()
        val reading = VitalReading(
            heartRateBpm = 72,
            activityState = ActivityState.RESTING,
            spo2Percent = 98,
            systolicMmHg = 118,
            diastolicMmHg = 76
        )
        val outcome = detector.evaluate(reading)
        assertTrue(outcome is EvaluationOutcome.Normal)
    }

    @Test
    fun highHeartRateIgnoredDuringExercise() {
        val detector = DangerDetector()
        val reading = VitalReading(
            heartRateBpm = 158,
            activityState = ActivityState.EXERCISING,
            spo2Percent = 97,
            systolicMmHg = 135,
            diastolicMmHg = 82
        )
        val outcome = detector.evaluate(reading)
        assertTrue(outcome is EvaluationOutcome.Normal)
        assertTrue((outcome as EvaluationOutcome.Normal).note?.contains("Exercising") == true)
    }

    @Test
    fun abnormalReadingsRequirePersistenceBeforeConfirmingDanger() {
        val detector = DangerDetector()
        val config = ThresholdConfig(requiredConsecutiveAbnormal = 2)
        val abnormal = VitalReading(
            heartRateBpm = 145,
            activityState = ActivityState.RESTING,
            spo2Percent = 96
        )

        val first = detector.evaluate(abnormal, config)
        assertTrue(first is EvaluationOutcome.PendingRecheck)
        assertEquals(1, (first as EvaluationOutcome.PendingRecheck).consecutiveCount)

        val second = detector.evaluate(abnormal, config)
        assertTrue(second is EvaluationOutcome.DangerConfirmed)
        assertEquals(VitalType.HEART_RATE, (second as EvaluationOutcome.DangerConfirmed).primaryType)
    }

    @Test
    fun singleNormalReadingResetsPersistenceCounter() {
        val detector = DangerDetector()
        val config = ThresholdConfig(requiredConsecutiveAbnormal = 2)
        val lowSpo2 = VitalReading(spo2Percent = 87)
        val normal = VitalReading(spo2Percent = 97)

        assertTrue(detector.evaluate(lowSpo2, config) is EvaluationOutcome.PendingRecheck)
        assertTrue(detector.evaluate(normal, config) is EvaluationOutcome.Normal)
        assertTrue(detector.evaluate(lowSpo2, config) is EvaluationOutcome.PendingRecheck)
    }

    @Test
    fun bloodPressureAndFallThresholdsWork() {
        val detector = DangerDetector()
        val config = ThresholdConfig(requiredConsecutiveAbnormal = 1)

        val highBp = detector.evaluate(VitalReading(systolicMmHg = 185, diastolicMmHg = 122), config)
        assertTrue(highBp is EvaluationOutcome.DangerConfirmed)

        val lowBp = detector.evaluate(VitalReading(systolicMmHg = 84, diastolicMmHg = 55), config)
        assertTrue(lowBp is EvaluationOutcome.DangerConfirmed)

        val fall = detector.evaluate(VitalReading(fallDetected = true), config)
        assertTrue(fall is EvaluationOutcome.DangerConfirmed)
        assertEquals(VitalType.FALL, (fall as EvaluationOutcome.DangerConfirmed).primaryType)
    }
}

class EmergencyCoordinatorTest {

    @Test
    fun smsPayloadIncludesNameVitalsTimeAndMapsLocation() {
        val profile = HealthProfile(fullName = "Amina Patel", emergencyNumber = "911")
        val reading = VitalReading(
            heartRateBpm = 148,
            activityState = ActivityState.RESTING,
            spo2Percent = 88
        )
        val location = GeoLocation(latitude = 37.7749, longitude = -122.4194)
        val sms = EmergencyCoordinator.buildEmergencySmsBody(
            profile = profile,
            reason = "Low SpO2",
            reading = reading,
            location = location,
            timestampMs = 1735689600000L
        )
        assertTrue(sms.contains("Amina Patel"))
        assertTrue(sms.contains("HR: 148 bpm"))
        assertTrue(sms.contains("SpO2: 88%"))
        assertTrue(sms.contains("https://maps.google.com/?q=37.7749,-122.4194"))
    }

    @Test
    fun clinicRankingOrdersClosestFirstAndEscalatesAfterTwoMinutes() {
        val userLoc = GeoLocation(37.7749, -122.4194)
        val clinics = listOf(
            RegisteredClinic("c2", "Far Clinic", "Addr 2", "555-2222", 37.8715, -122.2730),
            RegisteredClinic("c1", "Near Clinic", "Addr 1", "555-1111", 37.7760, -122.4180)
        )
        val ranked = EmergencyCoordinator.rankNearestClinics(clinics, userLoc)
        assertEquals("c1", ranked.first().id)

        val alert = EmergencyAlertRecord(
            id = "a1",
            patientUid = "u1",
            patientName = "Test",
            triggerReason = "SOS",
            summaryVitals = "HR: 145 bpm",
            location = userLoc,
            status = AlertStatus.ACTIVE,
            assignedClinicIds = listOf("c1"),
            createdAtMs = 1000L,
            escalateAtMs = 121_000L
        )
        assertFalse(EmergencyCoordinator.shouldEscalate(alert, 60_000L))
        assertTrue(EmergencyCoordinator.shouldEscalate(alert, 121_000L))
    }
}
