import { SettingsTips } from './settings-tips';

export default function Settings() {
  return (
    <main>
      <h1>Settings</h1>
      <form data-tour="settings-form" className="box">
        <label>
          Display name <input name="name" defaultValue="Ada" />
        </label>
      </form>
      <SettingsTips />
    </main>
  );
}
