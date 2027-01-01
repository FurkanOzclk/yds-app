import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';
import { useApp } from '../state/app';

/** Açık profil yoksa açılışa yönlendirir (derin bağlantıyla doğrudan açılan ekranlar için). */
export function withProfile<P extends object>(C: ComponentType<P>) {
  return function Guarded(props: P) {
    const app = useApp();
    if (!app.profile) return <Redirect href="/" />;
    return <C {...props} />;
  };
}
