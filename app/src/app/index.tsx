import { Redirect } from 'expo-router';
import { useApp } from '../state/app';

export default function Index() {
  const app = useApp();
  if (app.profile) return <Redirect href="/today" />;
  if (app.profiles.length === 0) return <Redirect href="/profiles/new" />;
  return <Redirect href="/profiles" />;
}
