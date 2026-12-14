package com.pulseguard.phone.data

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.pulseguard.phone.model.DataSource
import com.pulseguard.phone.model.VitalReading
import java.time.Instant
import java.time.temporal.ChronoUnit

class HealthConnectManager(private val context: Context) {

    val requiredPermissions = setOf(
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(OxygenSaturationRecord::class),
        HealthPermission.getReadPermission(BloodPressureRecord::class)
    )

    fun isAvailable(): Boolean {
        return HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE
    }

    suspend fun hasAllPermissions(): Boolean {
        if (!isAvailable()) return false
        val client = HealthConnectClient.getOrCreate(context)
        val granted = client.permissionController.getGrantedPermissions()
        return granted.containsAll(requiredPermissions)
    }

    suspend fun readLatestSpO2AndBloodPressure(): VitalReading? {
        if (!isAvailable() || !hasAllPermissions()) return null
        val client = HealthConnectClient.getOrCreate(context)
        val now = Instant.now()
        val windowStart = now.minus(24, ChronoUnit.HOURS)
        val range = TimeRangeFilter.between(windowStart, now)

        val spo2Response = client.readRecords(
            ReadRecordsRequest(
                recordType = OxygenSaturationRecord::class,
                timeRangeFilter = range
            )
        )
        val latestSpo2 = spo2Response.records.maxByOrNull { it.time }

        val bpResponse = client.readRecords(
            ReadRecordsRequest(
                recordType = BloodPressureRecord::class,
                timeRangeFilter = range
            )
        )
        val latestBp = bpResponse.records.maxByOrNull { it.time }

        if (latestSpo2 == null && latestBp == null) return null

        return VitalReading(
            spo2Percent = latestSpo2?.percentage?.value?.toInt(),
            spo2Source = if (latestSpo2 != null) DataSource.HEALTH_CONNECT else null,
            spo2TimestampMs = latestSpo2?.time?.toEpochMilli(),
            systolicMmHg = latestBp?.systolic?.inMillimetersOfMercury?.toInt(),
            diastolicMmHg = latestBp?.diastolic?.inMillimetersOfMercury?.toInt(),
            bpSource = if (latestBp != null) DataSource.HEALTH_CONNECT else null,
            bpTimestampMs = latestBp?.time?.toEpochMilli(),
            recordedAtMs = now.toEpochMilli()
        )
    }
}
