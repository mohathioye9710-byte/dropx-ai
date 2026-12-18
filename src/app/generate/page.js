import { redirect } from 'next/navigation';
export default function Page() {
  redirect('/analyzer?manual=1');
}
