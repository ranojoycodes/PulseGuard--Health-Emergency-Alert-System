package com.pulseguard.phone.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.pulseguard.phone.model.EmergencyAlertRecord
import com.pulseguard.phone.model.VitalReading
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun HistoryAndAlertsScreen(
    readings: List<VitalReading>,
    alerts: List<EmergencyAlertRecord>
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Heart Rate Trend", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        val hrPoints = readings.mapNotNull { it.heartRateBpm }.reversed()

        Card(
            colors = CardDefaults.cardColors(containerColor = Color.White),
            border = BorderStroke(1.dp, Color(0xFFE2E8F0))
        ) {
            if (hrPoints.size < 2) {
                Text(
                    "Record at least 2 heart rate readings (or run Simulator scenarios) to plot the trend graph.",
                    modifier = Modifier.padding(16.dp),
                    color = Color(0xFF64748B)
                )
            } else {
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(160.dp)
                        .padding(16.dp)
                ) {
                    val minVal = (hrPoints.minOrNull() ?: 40).coerceAtMost(40).toFloat()
                    val maxVal = (hrPoints.maxOrNull() ?: 160).coerceAtLeast(160).toFloat()
                    val span = (maxVal - minVal).coerceAtLeast(1f)
                    val path = Path()
                    hrPoints.forEachIndexed { idx, value ->
                        val x = idx.toFloat() / (hrPoints.size - 1) * size.width
                        val y = size.height - ((value - minVal) / span) * size.height
                        if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
                        drawCircle(Color(0xFF2563EB), radius = 5f, center = Offset(x, y))
                    }
                    drawPath(path, color = Color(0xFF2563EB), style = Stroke(width = 4f))
                }
            }
        }

        Text("Alert History", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        if (alerts.isEmpty()) {
            Text("No emergency alerts triggered yet.", color = Color(0xFF64748B))
        } else {
            alerts.forEach { alert ->
                val timeStr = SimpleDateFormat("MMM dd, HH:mm:ss", Locale.US).format(Date(alert.createdAtMs))
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color.White),
                    border = BorderStroke(1.dp, Color(0xFFE2E8F0))
                ) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("${alert.status.name} · $timeStr", fontWeight = FontWeight.Bold)
                        Text(alert.triggerReason)
                        Text(alert.summaryVitals, style = MaterialTheme.typography.bodySmall, color = Color(0xFF64748B))
                        if (!alert.respondingClinicName.isNullOrBlank()) {
                            Text("Accepted by: ${alert.respondingClinicName}", color = Color(0xFF166534), fontWeight = FontWeight.Medium)
                        }
                    }
                }
            }
        }
    }
}
