package com.pulseguard.phone

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Contacts
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.MonitorHeart
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import com.pulseguard.phone.ui.PulseGuardTheme
import com.pulseguard.phone.ui.PulseGuardViewModel
import com.pulseguard.phone.ui.screens.AuthScreen
import com.pulseguard.phone.ui.screens.ConsentScreen
import com.pulseguard.phone.ui.screens.ContactsScreen
import com.pulseguard.phone.ui.screens.DashboardScreen
import com.pulseguard.phone.ui.screens.HealthProfileScreen
import com.pulseguard.phone.ui.screens.HistoryAndAlertsScreen

class MainActivity : ComponentActivity() {
    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            PulseGuardTheme {
                val vm: PulseGuardViewModel = viewModel()
                val state by vm.uiState.collectAsState()
                var selectedTab by remember { mutableIntStateOf(0) }

                when {
                    !state.isSignedIn -> {
                        AuthScreen(
                            authError = state.authError,
                            onEmailSignIn = vm::signInWithEmail,
                            onEmailSignUp = vm::signUpWithEmail,
                            onGoogleSignInClick = {
                                // Trigger Credential Manager Google ID flow configured with your Web Client ID
                            }
                        )
                    }

                    !state.consent.isReadyForMonitoring -> {
                        ConsentScreen(onGrantConsent = vm::grantConsent)
                    }

                    else -> {
                        Scaffold(
                            topBar = {
                                TopAppBar(
                                    title = { Text("PulseGuard") },
                                    actions = {
                                        TextButton(onClick = vm::signOut) {
                                            Text("Sign Out")
                                        }
                                    }
                                )
                            },
                            bottomBar = {
                                NavigationBar {
                                    NavigationBarItem(
                                        selected = selectedTab == 0,
                                        onClick = { selectedTab = 0 },
                                        icon = { Icon(Icons.Default.MonitorHeart, contentDescription = null) },
                                        label = { Text("Monitor") }
                                    )
                                    NavigationBarItem(
                                        selected = selectedTab == 1,
                                        onClick = { selectedTab = 1 },
                                        icon = { Icon(Icons.Default.History, contentDescription = null) },
                                        label = { Text("History") }
                                    )
                                    NavigationBarItem(
                                        selected = selectedTab == 2,
                                        onClick = { selectedTab = 2 },
                                        icon = { Icon(Icons.Default.Contacts, contentDescription = null) },
                                        label = { Text("Contacts") }
                                    )
                                    NavigationBarItem(
                                        selected = selectedTab == 3,
                                        onClick = { selectedTab = 3 },
                                        icon = { Icon(Icons.Default.Person, contentDescription = null) },
                                        label = { Text("Profile") }
                                    )
                                }
                            }
                        ) { innerPadding ->
                            androidx.compose.foundation.layout.Box(Modifier.padding(innerPadding)) {
                                when (selectedTab) {
                                    0 -> DashboardScreen(
                                        state = state,
                                        onToggleSimulator = vm::toggleSimulator,
                                        onRunScenario = vm::runSimulatorScenario,
                                        onSyncHealthConnect = vm::syncHealthConnect,
                                        onManualSubmit = vm::submitManualVitals,
                                        onTriggerSos = { vm.triggerManualSos() },
                                        onCancelEmergency = vm::cancelEmergencyCountdown,
                                        onResolveEmergency = vm::resolveActiveEmergency
                                    )
                                    1 -> HistoryAndAlertsScreen(
                                        readings = state.readingHistory,
                                        alerts = state.alertHistory
                                    )
                                    2 -> ContactsScreen(
                                        contacts = state.contacts,
                                        onAddContact = vm::addEmergencyContact,
                                        onDeleteContact = vm::deleteEmergencyContact
                                    )
                                    3 -> HealthProfileScreen(
                                        profile = state.profile,
                                        thresholds = state.thresholds,
                                        onSave = vm::updateProfileAndThresholds
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
