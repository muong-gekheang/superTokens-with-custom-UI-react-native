import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  TouchableOpacity,
  TextInput,
  FlatList,
  Switch,
  ScrollView,
} from 'react-native';
import {
  GoogleSignin,
  GoogleSigninButton,
} from '@react-native-google-signin/google-signin';
import {
  appleAuth,
  AppleButton,
} from '@invertase/react-native-apple-authentication';
import Config from 'react-native-config';

import SuperTokens from 'supertokens-react-native';
import { Passkey } from 'react-native-passkey';

// -------------------------
// SuperTokens Init
// -------------------------

// const API_BASE_URL =
const API_BASE_URL = 'https://dev2.power-hub.app';

console.log('API_BASE_URL: ', API_BASE_URL);

// const API_BASE_URL = 'http://172.16.0.230:3036';
SuperTokens.init({
  apiDomain: API_BASE_URL,
  apiBasePath: '/auth',
  tokenTransferMethod: 'header',
});

// -------------------------
// Google Config
// -------------------------
GoogleSignin.configure({
  iosClientId: Config.IOS_CLIENT_ID,
});

// -------------------------
// Google Sign-In Function
// -------------------------
export const performGoogleSignIn = async (): Promise<string | null> => {
  try {
    await GoogleSignin.hasPlayServices();
    await GoogleSignin.signOut();

    const userInfo = await GoogleSignin.signIn();

    console.log('FULL USER INFO');
    console.log(JSON.stringify(userInfo, null, 2));

    // ✅ Correct token for SuperTokens
    const idToken = userInfo.data?.idToken;

    if (!idToken) {
      console.log('❌ No idToken returned from Google');
      return null;
    }

    console.log('id-token Code:', idToken);

    return idToken;
  } catch (e) {
    console.log('Google sign in failed with error', e);
    return null;
  }
};

// -------------------------
// App
// -------------------------
export default function App() {
  const [status, setStatus] = useState('Not logged in');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [signInPhone, setSignInPhone] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [includeOffline, setIncludeOffline] = useState(false);
  const [chargers, setChargers] = useState<any[]>([]);

  const [logPermissions, setLogPermissions] = useState<
    Record<string, 'loading' | 'allowed' | 'denied' | 'error'>
  >({});

  const [logsData, setLogsData] = useState<Record<string, any[]>>({});

  // -------------------------
  // Check session on app start
  // -------------------------
  useEffect(() => {
    const checkSession = async () => {
      const sessionExists = await SuperTokens.doesSessionExist();
      const userId = await SuperTokens.getUserId();
      console.log('📦 Session exists on startup:', sessionExists);
      console.log('USER ID: ', userId);
      if (sessionExists) {
        setIsLoggedIn(true);
        setStatus('✅ Session restored by SuperTokens SDK');
      }
    };
    checkSession();
  }, []);

  useEffect(() => {
    testChargerApi();
  }, [includeOffline]);

  // -------------------------
  // SEND OTP
  // -------------------------
  const handleSendOtp = async () => {
    try {
      setStatus('Sending OTP...');
      const response = await fetch(`${API_BASE_URL}/auth/phone/send-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone,
        }),
      });

      const data = await response.json();
      console.log('SEND OTP RESPONSE:', data);

      if (data.status === 'OK') {
        setStatus('✅ OTP Sent');
      } else {
        setStatus('❌ Failed to send OTP');
      }
    } catch (e: any) {
      console.log(e);
      Alert.alert('Error', e.message);
    }
  };

  const handleVerifyOtp = async () => {
    try {
      setStatus('Verifying OTP...');
      const response = await fetch(`${API_BASE_URL}/auth/phone/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone,
          otp,
        }),
      });

      const data = await response.json();
      console.log('VERIFY OTP RESPONSE:', data);
      if (data.status === 'OK') {
        setOtpVerified(true);
        setStatus('✅ OTP Verified');
      }
    } catch (e: any) {
      console.log(e);
      Alert.alert('Error', e.message);
    }
  };

  // -------------------------
  // SIGN UP
  // -------------------------
  const handleSignUp = async () => {
    try {
      if (!otpVerified) {
        Alert.alert('Error', 'Please verify OTP first');
        return;
      }

      setStatus('Signing Up...');

      const response = await fetch(`${API_BASE_URL}/auth/phone/sign-up`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          rid: 'session',
        },
        body: JSON.stringify({
          phone,
          password,
        }),
      });

      const data = await response.json();

      console.log('SIGN UP RESPONSE:', data);

      // -------------------------
      // HEADERS
      // -------------------------
      const accessToken = response.headers.get('st-access-token');
      const refreshToken = response.headers.get('st-refresh-token');
      const frontToken = response.headers.get('front-token');

      console.log('ACCESS TOKEN:', accessToken);
      console.log('REFRESH TOKEN:', refreshToken);
      console.log('FRONT TOKEN:', frontToken);

      // -------------------------
      // CHECK SESSION
      // -------------------------
      const exists = await SuperTokens.doesSessionExist();

      console.log('SESSION EXISTS:', exists);

      if (exists) {
        const userId = await SuperTokens.getUserId();

        console.log('USER ID:', userId);

        setIsLoggedIn(true);
        setStatus(`✅ Signed Up (${userId})`);
      } else {
        setStatus('❌ Session not created');
      }
    } catch (e: any) {
      console.log(e);
      Alert.alert('Error', e.message);
    }
  };

  // -------------------------
  // SIGN IN
  // -------------------------
  const handleSignIn = async () => {
    console.log('SIGN IN is pressed');
    try {
      setStatus('Signing In...');
      console.log('🚀 BEFORE REQUEST');
      const response = await fetch(`${API_BASE_URL}/auth/phone/sign-in`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          rid: 'session',
        },
        body: JSON.stringify({
          phone: signInPhone,
          password: signInPassword,
        }),
      });
      console.log('🚀 AFTER REQUEST');
      const data = await response.json();

      console.log('SIGN IN RESPONSE:', data);

      // -------------------------
      // HEADERS
      // -------------------------
      const accessToken = response.headers.get('st-access-token');
      const refreshToken = response.headers.get('st-refresh-token');
      const frontToken = response.headers.get('front-token');

      console.log('ACCESS TOKEN:', accessToken);
      console.log('REFRESH TOKEN:', refreshToken);
      console.log('FRONT TOKEN:', frontToken);

      // -------------------------
      // CHECK SESSION
      // -------------------------
      const exists = await SuperTokens.doesSessionExist();

      console.log('SESSION EXISTS:', exists);

      if (exists) {
        const userId = await SuperTokens.getUserId();

        console.log('USER ID:', userId);

        setIsLoggedIn(true);
        setStatus(`✅ Signed In (${userId})`);
      } else {
        setStatus('❌ Session not created');
      }
    } catch (e: any) {
      console.log(e);
      Alert.alert('Error', e.message);
    }
  };

  const handleGoogleLogin = async () => {
    setStatus('Logging in...');

    // 1. Get Google ID token
    const idToken = await performGoogleSignIn();

    if (!idToken) {
      setStatus('❌ Login failed');
      Alert.alert('Login failed', 'No auth code returned');
      return;
    }

    try {
      // 2. Send to SuperTokens backend
      const response = await fetch(`${API_BASE_URL}/auth/signinup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          rid: 'thirdParty',
        },
        body: JSON.stringify({
          thirdPartyId: 'google',
          clientType: 'ios',
          oAuthTokens: {
            id_token: idToken,
          },
        }),
      });

      const raw = await response.text();

      console.log('STATUS CODE:', response.status);
      console.log('RAW RESPONSE:', raw);

      const data = JSON.parse(raw);
      console.log(JSON.stringify(data));

      if (data.status === 'OK') {
        const sessionExists = await SuperTokens.doesSessionExist();
        console.log('📦 PROOF 1 - Session stored by SDK:', sessionExists);

        const userId = await SuperTokens.getUserId();
        console.log('👤 PROOF 2 - UserId from SDK:', userId);

        const accessToken = response.headers.get('st-access-token');
        const refreshToken = response.headers.get('st-refresh-token');
        console.log('✅ Access Token:', accessToken);
        console.log('✅ Refresh Token:', refreshToken);
        setIsLoggedIn(true);
        setStatus(`✅ Logged in as ${data.user?.emails?.[0] ?? 'user'}`);
      } else {
        console.log('❌ SuperTokens error:', data);
        setStatus(`❌ Failed: ${data.status}`);
        Alert.alert('Login failed', data.status);
      }
    } catch (err: any) {
      console.log('Backend error:', err);
      setStatus('❌ Backend error');
      Alert.alert('Error', err.message);
    }
  };

  const handleAppleLogin = async () => {
    setStatus('Logging in with Apple...');
    try {
      const appleAuthRequest = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
      });
      const { identityToken } = appleAuthRequest;
      if (!identityToken) {
        setStatus('❌ No identity token from Apple');
        Alert.alert('Login failed', 'No identity token returned');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/auth/signinup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          rid: 'thirdParty',
        },
        body: JSON.stringify({
          thirdPartyId: 'apple',
          clientType: 'ios',
          oAuthTokens: {
            id_token: identityToken,
          },
        }),
      });

      const raw = await response.text();
      console.log('STATUS CODE:', response.status);
      console.log('RAW RESPONSE:', raw);

      const data = JSON.parse(raw);

      if (data.status === 'OK') {
        const sessionExists = await SuperTokens.doesSessionExist();
        console.log('📦 Session stored by SDK:', sessionExists);

        const userId = await SuperTokens.getUserId();
        console.log('👤 UserId from SDK:', userId);

        setIsLoggedIn(true);
        setStatus(`✅ Logged in with Apple (${userId})`);
      } else {
        console.log('❌ SuperTokens error:', data);
        setStatus(`❌ Failed: ${data.status}`);
        Alert.alert('Login failed', data.status);
      }
    } catch (e: any) {
      console.log('Apple login error:', e);
      setStatus('❌ Apple login error');
      Alert.alert('Error', e.message);
    }
  };

  // -------------------------
  // Logout Handler — using SDK
  // -------------------------
  const handleLogout = async () => {
    // ✅ This calls /auth/session/remove on backend

    await fetch(`${API_BASE_URL}/auth/session/logout`, {
      method: 'POST',
      credentials: 'include', // important if using cookies/session
    });

    // and clears all tokens stored by the SDK
    await SuperTokens.signOut();

    const sessionExists = await SuperTokens.doesSessionExist();
    console.log('📦 Session after signOut:', sessionExists); // should be false

    setIsLoggedIn(false);
    setStatus('Not logged in');
  };

  // -------------------------
  // SETUP PASSKEY (logged in)
  // -------------------------
  const handleSetupPasskey = async () => {
    try {
      setStatus('Setting up passkey...');

      const accessToken = await SuperTokens.getAccessToken();

      const optionsRes = await fetch(
        `${API_BASE_URL}/passkey/register/options`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );
      const options = await optionsRes.json();
      console.log('PASSKEY REGISTER OPTIONS:', options);
      // if (!optionsRes.ok)
      //   throw new Error(options.message ?? 'Failed to get register options');

      console.log('CREATING PASSKEY..........');
      const registrationResult = await Passkey.create(options);
      console.log('RAW PASSKEY RESULT:', registrationResult);

      console.log('VERIFYING OPTION........');
      const verifyRes = await fetch(`${API_BASE_URL}/passkey/register/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(registrationResult),
      });

      const verifyData = await verifyRes.json();
      console.log('PASSKEY REGISTER VERIFY:', verifyData);
      if (!verifyRes.ok)
        throw new Error(
          verifyData.message ?? 'Passkey registration verification failed',
        );

      setStatus('✅ Passkey set up successfully');
      Alert.alert('✅ Success', 'Passkey has been set up!');
    } catch (e: any) {
      console.log('Passkey setup error:', e);
      setStatus('❌ Passkey setup failed');
      Alert.alert('Error', e.message);
    }
  };

  // -------------------------
  // SIGN IN WITH PASSKEY
  // -------------------------
  const handlePasskeyLogin = async () => {
    try {
      setStatus('Authenticating with passkey...');

      const optionsRes = await fetch(
        `${API_BASE_URL}/passkey/authentication/options`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
      );

      const { sessionId, ...options } = await optionsRes.json();

      console.log('PASSKEY AUTH OPTIONS:', options);
      if (!optionsRes.ok)
        throw new Error(options.message ?? 'Failed to get auth options');

      const authResult = await Passkey.get(options);
      console.log('PASSKEY AUTH RESULT:', authResult);

      const verifyRes = await fetch(
        `${API_BASE_URL}/passkey/authentication/verify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', rid: 'session' },
          body: JSON.stringify({ credential: authResult }),
        },
      );

      const verifyData = await verifyRes.json();
      console.log('PASSKEY AUTH VERIFY:', verifyData);
      if (!verifyRes.ok)
        throw new Error(verifyData.message ?? 'Passkey authentication failed');

      const sessionExists = await SuperTokens.doesSessionExist();
      if (sessionExists) {
        const userId = await SuperTokens.getUserId();
        setIsLoggedIn(true);
        setStatus(`✅ Signed in with Passkey (${userId})`);
      } else {
        setStatus('❌ Session not created after passkey auth');
      }
    } catch (e: any) {
      console.log('Passkey login error:', e);
      // User cancelled the native prompt — don't show error
      if (e.message?.includes('cancel') || e.message?.includes('Cancel'))
        return;
      setStatus('❌ Passkey login failed');
      Alert.alert('Error', e.message);
    }
  };

  const testChargerApi = async () => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/chargers?includeOffline=${includeOffline}`,
        { method: 'GET', headers: { 'Content-Type': 'application/json' } },
      );
      const data = await res.json();
      console.log('CHARGERS:', data);
      setChargers(data);

      data.forEach((item: any) => {
        const id = item.chargePointId ?? item.id ?? 'unknown';
        getChargerLogs(id);
      });
    } catch (e) {
      console.log(e);
    }
  };

  const getChargerLogs = async (chargePointId: string) => {
    console.log(`\n📋 ====== FETCHING LOGS FOR: ${chargePointId} ======`);
    setLogPermissions(prev => ({ ...prev, [chargePointId]: 'loading' }));

    try {
      const response = await fetch(
        `${API_BASE_URL}/chargers/${chargePointId}/logs`,
        { method: 'GET', headers: { 'Content-Type': 'application/json' } },
      );

      console.log(`📡 Status: ${response.status} for ${chargePointId}`);

      if (response.status === 401 || response.status === 403) {
        console.log(`🚫 PERMISSION DENIED for ${chargePointId}`);
        setLogPermissions(prev => ({ ...prev, [chargePointId]: 'denied' }));
        return;
      }

      const data = await response.json();
      console.log(
        `✅ LOGS for ${chargePointId}:`,
        JSON.stringify(data, null, 2),
      );

      setLogsData(prev => ({
        ...prev,
        [chargePointId]: Array.isArray(data) ? data : [data],
      }));
      setLogPermissions(prev => ({ ...prev, [chargePointId]: 'allowed' }));
    } catch (e: any) {
      console.log(`❌ ERROR for ${chargePointId}:`, e.message);
      setLogPermissions(prev => ({ ...prev, [chargePointId]: 'error' }));
    }
  };

  return (
    <ScrollView
      style={styles.scrollContainer}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.container}>
        <Text style={styles.title}>Authentication Demo</Text>

        <Text style={styles.status}>{status}</Text>

        {!isLoggedIn ? (
          <>
            {/* -------------------------
              PHONE AUTH SECTION
          ------------------------- */}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Phone Authentication</Text>

              {/* PHONE INPUT */}
              <TextInput
                style={styles.input}
                placeholder="Enter phone number"
                placeholderTextColor="#999"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />

              {/* SEND OTP */}
              <TouchableOpacity style={styles.button} onPress={handleSendOtp}>
                <Text style={styles.buttonText}>Send OTP</Text>
              </TouchableOpacity>

              {/* OTP INPUT */}
              <TextInput
                style={styles.input}
                placeholder="Enter OTP"
                placeholderTextColor="#999"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
              />

              {/* VERIFY OTP */}
              <TouchableOpacity style={styles.button} onPress={handleVerifyOtp}>
                <Text style={styles.buttonText}>Verify OTP</Text>
              </TouchableOpacity>

              {/* PASSWORD INPUT */}
              <TextInput
                style={styles.input}
                placeholder="Set Password"
                placeholderTextColor="#999"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />

              {/* SIGN UP */}
              <TouchableOpacity
                style={styles.signUpButton}
                onPress={handleSignUp}
              >
                <Text style={styles.buttonText}>Sign Up</Text>
              </TouchableOpacity>

              {/* SIGN IN */}
              <Text style={styles.sectionTitle}>Phone Sign In</Text>

              {/* PHONE INPUT */}
              <TextInput
                style={styles.input}
                placeholder="Enter phone number"
                placeholderTextColor="#999"
                value={signInPhone}
                onChangeText={setSignInPhone}
                keyboardType="phone-pad"
              />

              {/* PASSWORD INPUT */}
              <TextInput
                style={styles.input}
                placeholder="Enter password"
                placeholderTextColor="#999"
                value={signInPassword}
                onChangeText={setSignInPassword}
                secureTextEntry
              />

              {/* SIGN IN */}
              <TouchableOpacity
                style={styles.signInButton}
                onPress={handleSignIn}
              >
                <Text style={styles.buttonText}>Sign In</Text>
              </TouchableOpacity>
            </View>

            {/* -------------------------
                  GOOGLE LOGIN
            ------------------------- */}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Third Party Login</Text>

              <GoogleSigninButton
                size={GoogleSigninButton.Size.Wide}
                color={GoogleSigninButton.Color.Dark}
                onPress={handleGoogleLogin}
              />

              {/* -------------------------
                    APPLE LOGIN
              ------------------------- */}

              <AppleButton
                buttonStyle={AppleButton.Style.BLACK}
                buttonType={AppleButton.Type.SIGN_IN}
                style={{
                  width: 192,
                  height: 45,
                  marginTop: 12,
                  alignSelf: 'center',
                }}
                onPress={handleAppleLogin}
              />
            </View>

            {/* -------------------------
                  PASSKEY LOGIN
            ------------------------- */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Passkey</Text>
              <TouchableOpacity
                style={styles.passkeyLoginButton}
                onPress={handlePasskeyLogin}
              >
                <Text style={styles.buttonText}>🔑 Sign in with Passkey</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Text style={styles.logoutText}>Sign Out</Text>
            </TouchableOpacity>

            {/* -------------------------
                  SETUP PASSKEY (logged in)
            ------------------------- */}
            <TouchableOpacity
              style={styles.passkeySetupButton}
              onPress={handleSetupPasskey}
            >
              <Text style={styles.buttonText}>🔑 Set Up Passkey</Text>
            </TouchableOpacity>
          </>
        )}

        {/* 🔥 TOGGLE UI */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginBottom: 16,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: '600' }}>
            Include Offline Chargers
          </Text>

          <Switch value={includeOffline} onValueChange={setIncludeOffline} />
        </View>

        {/* CHARGER LIST — permission only */}
        <FlatList
          data={chargers}
          keyExtractor={(_, index) => index.toString()}
          scrollEnabled={false}
          renderItem={({ item }) => {
            const id = item.chargePointId ?? item.id ?? 'unknown';
            const perm = logPermissions[id];
            return (
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: '#eee',
                }}
              >
                <Text style={{ fontSize: 14, color: '#000' }}>{id}</Text>
                <Text
                  style={{
                    fontSize: 13,
                    color:
                      perm === 'allowed'
                        ? '#34C759'
                        : perm === 'denied'
                        ? '#FF3B30'
                        : '#999',
                  }}
                >
                  {perm === 'allowed'
                    ? '✅ Allowed'
                    : perm === 'denied'
                    ? '🚫 No Permission'
                    : perm === 'loading'
                    ? '⏳ Checking...'
                    : perm === 'error'
                    ? '❌ Error'
                    : '—'}
                </Text>
              </View>
            );
          }}
        />
      </View>
    </ScrollView>
  );
}

// -------------------------
// Styles
// -------------------------
const styles = StyleSheet.create({
  // container: {
  //   flex: 1,
  //   justifyContent: 'center',
  //   paddingHorizontal: 24,
  //   backgroundColor: '#fff',
  // },

  scrollContainer: {
    flex: 1, // ScrollView itself takes full height
    backgroundColor: '#your-bg-color',
  },
  container: {
    // Keep all your existing container styles here,
    // but remove `flex: 1` if you had it — contentContainer
    // should grow naturally, not be fixed height
    padding: 16,
    paddingBottom: 40, // add some bottom breathing room
  },

  title: {
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 20,
    color: '#000',
  },

  status: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
    color: '#000',
  },

  card: {
    backgroundColor: '#f5f5f5',
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    gap: 12,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
    marginBottom: 10,
  },

  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    color: '#000',
  },

  button: {
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },

  signUpButton: {
    backgroundColor: '#34C759',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },

  signInButton: {
    backgroundColor: '#5856D6',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },

  logoutButton: {
    backgroundColor: '#ff3b30',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },

  passkeyLoginButton: {
    backgroundColor: '#1C1C1E',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },

  passkeySetupButton: {
    backgroundColor: '#FF9500',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 20,
  },

  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },

  logoutText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },

  appleButton: {
    width: 192,
    height: 48,
  },
});
