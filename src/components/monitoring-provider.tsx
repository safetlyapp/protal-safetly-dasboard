'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shield, Smartphone } from 'lucide-react';
import type { Socket } from 'socket.io-client';
import {
  getMonitoringDevices,
  getParentChildren,
  type MonitoringDevice,
  type ParentChildSummary,
  UnauthorizedMonitoringError,
  updateMonitoringPolicy,
} from '@/lib/monitoring-api';
import {
  createMonitoringSocket,
  type MonitoringLocation,
  type WebRtcPayload,
  type WebRtcStatusPayload,
} from '@/lib/monitoring-socket';
import { clientLogger } from '@/lib/client-logger';
import { AUTH_STATE_CHANGED_EVENT } from '@/components/header';

export type ManagedDevice = {
  device: MonitoringDevice;
  child: NonNullable<MonitoringDevice['child']>;
};

export type ChildWorkspaceSlot = {
  child: {
    id: string;
    username: string;
    email: string;
    expireDate: string | null;
    isPremium: boolean;
    daysRemaining: number;
  };
  device: MonitoringDevice | null;
};

type WebRtcListener = {
  onAnswer: (payload: WebRtcPayload) => void;
  onIce: (payload: WebRtcPayload) => void;
  onStatus?: (payload: WebRtcStatusPayload) => void;
  onCameraDisabled?: () => void;
  onDeviceOffline?: (reason: string) => void;
  onChildSwitch?: () => void;
};

type PolicyFeedback = { kind: 'saved' | 'error'; text: string };

type MonitoringContextValue = {
  childSlots: ChildWorkspaceSlot[];
  devices: ManagedDevice[];
  selectedSlot: ChildWorkspaceSlot | undefined;
  selected: ManagedDevice | undefined;
  selectedChildId: string;
  setSelectedChildId: (childId: string) => void;
  setSelectedId: (deviceId: string) => void;
  locationsByDevice: Record<string, MonitoringLocation>;
  activeLocation: MonitoringLocation | null;
  message: string;
  setMessage: (msg: string) => void;
  hasToken: boolean | null;
  loading: boolean;
  savingPolicy: boolean;
  policyFeedback: PolicyFeedback | null;
  setPolicyFeedback: (fb: PolicyFeedback | null) => void;
  socketRef: React.MutableRefObject<Socket | null>;
  sendAction: (action: 'LOCK_NOW' | 'RING_PHONE' | 'LOCATE_NOW') => void;
  savePolicy: (patch: Partial<MonitoringDevice['policy']>) => Promise<void>;
  registerWebRtcListener: (listener: WebRtcListener | null) => void;
};

const SELECTED_CHILD_STORAGE_KEY = 'Seftly-selected-child';

const MonitoringContext = createContext<MonitoringContextValue | null>(null);

function readStoredAccountRole(): 'parent' | 'kid' | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem('Seftly-account');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { role?: string };
    return parsed.role === 'parent' ? 'parent' : parsed.role === 'kid' ? 'kid' : null;
  } catch {
    return null;
  }
}

export function MonitoringProvider({ children }: { children: React.ReactNode }) {
  const [devices, setDevices] = useState<ManagedDevice[]>([]);
  const [parentChildren, setParentChildren] = useState<ParentChildSummary[]>([]);
  const [selectedChildId, setSelectedChildIdState] = useState('');
  const [locationsByDevice, setLocationsByDevice] = useState<
    Record<string, MonitoringLocation>
  >({});
  const [messagesByChild, setMessagesByChild] = useState<Record<string, string>>(
    {},
  );
  const [globalMessage, setGlobalMessage] = useState('Loading connected devices...');
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyFeedbackByChild, setPolicyFeedbackByChild] = useState<
    Record<string, PolicyFeedback | null>
  >({});

  const pathname = usePathname();
  const socketRef = useRef<Socket | null>(null);
  const selectedChildIdRef = useRef('');
  const webRtcListenerRef = useRef<WebRtcListener | null>(null);

  const childSlots = useMemo<ChildWorkspaceSlot[]>(() => {
    const deviceByChildId = new Map<string, ManagedDevice>();
    for (const item of devices) {
      if (!deviceByChildId.has(item.child.id)) {
        deviceByChildId.set(item.child.id, item);
      }
    }

    const slots: ChildWorkspaceSlot[] = [];
    const seen = new Set<string>();

    for (const c of parentChildren) {
      seen.add(c.id);
      const paired = deviceByChildId.get(c.id);
      slots.push({
        child: {
          id: c.id,
          username: c.username,
          email: c.email,
          expireDate: c.expireDate,
          isPremium: c.isPremium,
          daysRemaining: c.daysRemaining,
        },
        device: paired?.device ?? null,
      });
    }

    for (const item of devices) {
      if (seen.has(item.child.id)) continue;
      seen.add(item.child.id);
      slots.push({
        child: {
          id: item.child.id,
          username: item.child.username,
          email: item.child.email,
          expireDate: null,
          isPremium: false,
          daysRemaining: 0,
        },
        device: item.device,
      });
    }

    return slots.sort((a, b) => {
      const aScore = a.device?.isOnline ? 2 : a.device ? 1 : 0;
      const bScore = b.device?.isOnline ? 2 : b.device ? 1 : 0;
      if (bScore !== aScore) return bScore - aScore;
      return a.child.username.localeCompare(b.child.username);
    });
  }, [devices, parentChildren]);

  const selectedSlot = useMemo(
    () =>
      childSlots.find((slot) => slot.child.id === selectedChildId) ??
      childSlots[0],
    [childSlots, selectedChildId],
  );

  const selected = useMemo<ManagedDevice | undefined>(() => {
    if (!selectedSlot?.device) return undefined;
    return {
      device: selectedSlot.device,
      child: {
        id: selectedSlot.child.id,
        username: selectedSlot.child.username,
        email: selectedSlot.child.email,
      },
    };
  }, [selectedSlot]);

  selectedChildIdRef.current = selectedSlot?.child.id ?? '';

  const setSelectedChildId = useCallback((childId: string) => {
    if (childId && childId !== selectedChildIdRef.current) {
      webRtcListenerRef.current?.onChildSwitch?.();
    }
    setSelectedChildIdState(childId);
    if (typeof window !== 'undefined' && childId) {
      window.sessionStorage.setItem(SELECTED_CHILD_STORAGE_KEY, childId);
      const url = new URL(window.location.href);
      if (url.searchParams.has('child')) {
        url.searchParams.set('child', childId);
        window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      }
    }
  }, []);

  const setSelectedId = useCallback(
    (deviceId: string) => {
      const match = devices.find((item) => item.device.id === deviceId);
      if (match) {
        setSelectedChildId(match.child.id);
      }
    },
    [devices, setSelectedChildId],
  );

  // Sync initial or deep-linked ?child=<id> query parameter on route/slot load
  useEffect(() => {
    if (typeof window === 'undefined' || childSlots.length === 0) return;
    const paramChild = new URLSearchParams(window.location.search).get('child');
    if (paramChild && childSlots.some((slot) => slot.child.id === paramChild)) {
      setSelectedChildIdState(paramChild);
      window.sessionStorage.setItem(SELECTED_CHILD_STORAGE_KEY, paramChild);
      return;
    }
    const stored = window.sessionStorage.getItem(SELECTED_CHILD_STORAGE_KEY);
    if (stored && childSlots.some((slot) => slot.child.id === stored)) {
      setSelectedChildIdState(stored);
    } else if (childSlots[0]) {
      setSelectedChildIdState((prev) =>
        prev && childSlots.some((slot) => slot.child.id === prev)
          ? prev
          : childSlots[0].child.id,
      );
    }
  }, [childSlots, pathname]);

  useEffect(() => {
    const connectMonitoring = () => {
      const token = window.localStorage.getItem('Seftly-token');
      const role = readStoredAccountRole();
      if (!token || role === 'kid') {
        setHasToken(token ? true : false);
        setLoading(false);
        setDevices([]);
        setParentChildren([]);
        socketRef.current?.disconnect();
        socketRef.current = null;
        setGlobalMessage(
          role === 'kid'
            ? 'Parent account required for device monitoring.'
            : 'Sign in as a parent to open monitoring.',
        );
        return () => {};
      }

      setHasToken(true);
      setLoading(true);
      let cancelled = false;
      let socket: Socket | undefined;

      Promise.all([getMonitoringDevices(token), getParentChildren(token)])
        .then(([deviceList, childrenList]) => {
          if (cancelled) return;
          clientLogger.info('monitoring_devices_loaded', {
            count: deviceList.length,
            childrenCount: childrenList.length,
          });
          setDevices(deviceList);
          setParentChildren(childrenList);
          setLoading(false);
          setGlobalMessage(
            deviceList.length
              ? 'Monitoring connection ready.'
              : childrenList.length
                ? 'Waiting for child app sign-in to pair a device.'
                : 'No child accounts found yet.',
          );

          socket = createMonitoringSocket(token, {
            onLocation: (loc) => {
              setLocationsByDevice((prev) => ({
                ...prev,
                [loc.deviceId]: loc,
              }));
            },
            onPolicy: (payload) =>
              setDevices((current) =>
                current.map((item) =>
                  item.device.id === payload.deviceId
                    ? {
                        ...item,
                        device: {
                          ...item.device,
                          policy: { ...item.device.policy, ...payload.policy },
                        },
                      }
                    : item,
                ),
              ),
            onDeviceStatus: (payload) => {
              let affectedChildId = '';
              setDevices((current) =>
                current.map((item) => {
                  if (item.device.id !== payload.deviceId) return item;
                  affectedChildId = item.child.id;
                  return {
                    ...item,
                    device: {
                      ...item.device,
                      isOnline: payload.isOnline,
                      lastSeen: payload.lastSeen ?? item.device.lastSeen,
                      telemetry:
                        payload.publicIp && item.device.telemetry
                          ? { ...item.device.telemetry, publicIp: payload.publicIp }
                          : item.device.telemetry,
                    },
                  };
                }),
              );
              if (affectedChildId) {
                setMessagesByChild((prev) => ({
                  ...prev,
                  [affectedChildId]: payload.isOnline
                    ? 'Child device is back online. Monitoring connection ready.'
                    : 'Child device went offline.',
                }));
              }
              if (
                !payload.isOnline &&
                affectedChildId === selectedChildIdRef.current
              ) {
                webRtcListenerRef.current?.onDeviceOffline?.(
                  'Child device went offline (mobile data lost or phone powered off).',
                );
              }
            },
            onDeviceTelemetry: (payload) => {
              setDevices((current) =>
                current.map((item) =>
                  item.device.id === payload.deviceId
                    ? {
                        ...item,
                        device: {
                          ...item.device,
                          deviceName:
                            payload.deviceName ??
                            payload.telemetry.deviceName ??
                            item.device.deviceName,
                          telemetry: payload.telemetry,
                          batteryLevel: payload.telemetry.batteryLevel,
                          isOnline: true,
                          lastSeen: payload.lastSeen,
                        },
                      }
                    : item,
                ),
              );
            },
            onWebRtcAnswer: (payload) =>
              webRtcListenerRef.current?.onAnswer(payload),
            onWebRtcIce: (payload) => webRtcListenerRef.current?.onIce(payload),
            onWebRtcStatus: (payload) =>
              webRtcListenerRef.current?.onStatus?.(payload),
          });
          socketRef.current = socket;
        })
        .catch((error) => {
          if (cancelled) return;
          setLoading(false);
          if (error instanceof UnauthorizedMonitoringError) {
            window.localStorage.removeItem('Seftly-token');
            setHasToken(false);
            setGlobalMessage(error.message);
            return;
          }
          clientLogger.error('monitoring_devices_failed', {
            error: error instanceof Error ? error.name : 'unknown',
          });
          setGlobalMessage(
            error instanceof Error ? error.message : 'Could not load monitoring.',
          );
        });

      return () => {
        cancelled = true;
        socket?.disconnect();
        socketRef.current = null;
      };
    };

    let cleanup = connectMonitoring();
    const handleAuthChange = () => {
      cleanup();
      cleanup = connectMonitoring();
    };
    window.addEventListener(AUTH_STATE_CHANGED_EVENT, handleAuthChange);
    return () => {
      cleanup();
      window.removeEventListener(AUTH_STATE_CHANGED_EVENT, handleAuthChange);
    };
  }, []);

  const setMessage = useCallback((msg: string) => {
    const cid = selectedChildIdRef.current;
    if (!cid) {
      setGlobalMessage(msg);
      return;
    }
    setMessagesByChild((prev) => ({ ...prev, [cid]: msg }));
  }, []);

  const setPolicyFeedback = useCallback((fb: PolicyFeedback | null) => {
    const cid = selectedChildIdRef.current;
    if (!cid) return;
    setPolicyFeedbackByChild((prev) => ({ ...prev, [cid]: fb }));
  }, []);

  const sendAction = useCallback(
    (action: 'LOCK_NOW' | 'RING_PHONE' | 'LOCATE_NOW') => {
      if (!selected || !selected.device.isOnline || !socketRef.current) return;
      const targetChildId = selected.child.id;
      const targetUsername = selected.child.username;
      clientLogger.info('device_action_requested', { action });
      socketRef.current
        .timeout(10000)
        .emit(
          'device:action',
          { deviceId: selected.device.id, action },
          (
            error: Error | null,
            response: { ok?: boolean; error?: string } | undefined,
          ) => {
            if (error || response?.ok === false) {
              clientLogger.warn('device_action_failed', { action });
              setMessagesByChild((prev) => ({
                ...prev,
                [targetChildId]:
                  response?.error ?? 'The child action timed out.',
              }));
            } else {
              clientLogger.info('device_action_acknowledged', { action });
              setMessagesByChild((prev) => ({
                ...prev,
                [targetChildId]: `${action.replaceAll('_', ' ').toLowerCase()} sent to ${targetUsername}.`,
              }));
            }
          },
        );
    },
    [selected],
  );

  const savePolicy = useCallback(
    async (patch: Partial<MonitoringDevice['policy']>) => {
      const token = window.localStorage.getItem('Seftly-token');
      if (!token || !selected) return;
      const targetChildId = selected.child.id;
      const targetDeviceId = selected.device.id;
      setSavingPolicy(true);
      setPolicyFeedbackByChild((prev) => ({ ...prev, [targetChildId]: null }));
      try {
        const updated = await updateMonitoringPolicy(token, targetDeviceId, patch);
        setDevices((current) =>
          current.map((item) =>
            item.device.id === updated.id
              ? { ...item, device: { ...item.device, ...updated } }
              : item,
          ),
        );
        if (
          patch.cameraDisabled === true &&
          targetChildId === selectedChildIdRef.current
        ) {
          webRtcListenerRef.current?.onCameraDisabled?.();
        }
        setPolicyFeedbackByChild((prev) => ({
          ...prev,
          [targetChildId]: {
            kind: 'saved',
            text: `Protection rules saved and synced for ${selected.child.username}.`,
          },
        }));
        setMessagesByChild((prev) => ({
          ...prev,
          [targetChildId]: `Protection rules updated for ${selected.child.username}.`,
        }));
      } catch (error) {
        if (error instanceof UnauthorizedMonitoringError) {
          window.localStorage.removeItem('Seftly-token');
          setHasToken(false);
          setGlobalMessage(error.message);
          return;
        }
        const text =
          error instanceof Error ? error.message : 'Could not save rules.';
        setPolicyFeedbackByChild((prev) => ({
          ...prev,
          [targetChildId]: { kind: 'error', text },
        }));
        setMessagesByChild((prev) => ({ ...prev, [targetChildId]: text }));
      } finally {
        setSavingPolicy(false);
      }
    },
    [selected],
  );

  const registerWebRtcListener = useCallback(
    (listener: WebRtcListener | null) => {
      webRtcListenerRef.current = listener;
    },
    [],
  );

  const activeLocation = selected
    ? (locationsByDevice[selected.device.id] ?? null)
    : null;

  const currentMessage = selectedSlot
    ? (messagesByChild[selectedSlot.child.id] ??
      (selectedSlot.device
        ? selectedSlot.device.isOnline
          ? `${selectedSlot.child.username} is online and ready.`
          : `${selectedSlot.child.username}'s device is currently offline.`
        : `${selectedSlot.child.username} has not paired a phone yet.`))
    : globalMessage;

  const currentPolicyFeedback = selectedSlot
    ? (policyFeedbackByChild[selectedSlot.child.id] ?? null)
    : null;

  const value = useMemo<MonitoringContextValue>(
    () => ({
      childSlots,
      devices,
      selectedSlot,
      selected,
      selectedChildId: selectedSlot?.child.id ?? '',
      setSelectedChildId,
      setSelectedId,
      locationsByDevice,
      activeLocation,
      message: currentMessage,
      setMessage,
      hasToken,
      loading,
      savingPolicy,
      policyFeedback: currentPolicyFeedback,
      setPolicyFeedback,
      socketRef,
      sendAction,
      savePolicy,
      registerWebRtcListener,
    }),
    [
      childSlots,
      devices,
      selectedSlot,
      selected,
      setSelectedChildId,
      setSelectedId,
      locationsByDevice,
      activeLocation,
      currentMessage,
      setMessage,
      hasToken,
      loading,
      savingPolicy,
      currentPolicyFeedback,
      setPolicyFeedback,
      sendAction,
      savePolicy,
      registerWebRtcListener,
    ],
  );

  return (
    <MonitoringContext.Provider value={value}>
      {children}
    </MonitoringContext.Provider>
  );
}

export function useMonitoring() {
  const ctx = useContext(MonitoringContext);
  if (!ctx) {
    throw new Error('useMonitoring must be used within MonitoringProvider');
  }
  return ctx;
}

export function MonitoringAuthGate({ children }: { children: React.ReactNode }) {
  const { hasToken } = useMonitoring();

  if (hasToken === null) {
    return (
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="h-24 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200/70" />
        <div className="h-56 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200/70" />
      </div>
    );
  }

  if (!hasToken) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center">
        <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-xs">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#f16521]">
            <Shield className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-xl font-semibold text-slate-900">
            Parent access required
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Sign in as a parent before opening device controls.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#f16521] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#d95012]"
          >
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function UnpairedChildState({
  childName,
  featureName,
}: {
  childName: string;
  featureName: string;
}) {
  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
        <Smartphone className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">
        No device paired for {childName} yet
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
        To view {featureName} separately for <span className="font-semibold text-slate-700">{childName}</span>,
        sign in with <span className="font-semibold text-slate-700">{childName}</span> inside the Safetly
        Child Android app on their phone.
      </p>
    </section>
  );
}
