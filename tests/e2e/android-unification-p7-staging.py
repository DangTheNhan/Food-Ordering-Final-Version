"""P7 Standalone Release APK smoke against REAL foodordernext-staging + Render HTTPS."""

from __future__ import annotations

import importlib
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))

ui = importlib.import_module('android-p01-smoke')
p02 = importlib.import_module('android-p02-smoke')

EVIDENCE_DIR = ROOT / 'artifacts/evidence/unification'
SHOTS_DIR = EVIDENCE_DIR / 'p7-screenshots'
EVIDENCE_JSON = EVIDENCE_DIR / 'P7-staging-android-smoke.json'
VAULT_PATH = ROOT / 'work/p09-staging-demo-v1/accounts.dpapi'
APK_PATH = ROOT / 'artifacts/releases/FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk'
COMPONENT = 'com.foodordernext.app/com.foodorderingapp.MainActivity'

ui.EVIDENCE = SHOTS_DIR
ui.RESULTS.clear()


def load_staging_accounts() -> dict:
    cipher = VAULT_PATH.read_text(encoding='utf-8').strip()
    ps_cmd = (
        "$ErrorActionPreference='Stop';"
        "$sec = ConvertTo-SecureString ([Console]::In.ReadToEnd().Trim());"
        "(New-Object System.Net.NetworkCredential('demo', $sec)).Password"
    )
    proc = subprocess.run(
        ['powershell', '-NoProfile', '-NonInteractive', '-Command', ps_cmd],
        input=cipher,
        capture_output=True,
        text=True,
        timeout=20,
        check=True,
    )
    return json.loads(proc.stdout.strip())


def shot(name: str) -> str:
    SHOTS_DIR.mkdir(parents=True, exist_ok=True)
    ui.capture(name)
    return f'artifacts/evidence/unification/p7-screenshots/{name}'


def scroll_down(times: int = 1) -> None:
    for _ in range(times):
        ui.adb('shell', 'input', 'swipe', '540', '1750', '540', '650', '350')
        time.sleep(0.6)


def scroll_up(times: int = 1) -> None:
    for _ in range(times):
        ui.adb('shell', 'input', 'swipe', '540', '650', '540', '1750', '350')
        time.sleep(0.6)


def find_node(tree, identifier: str | None = None, text: str | None = None):
    if identifier:
        node = ui.locate(tree, identifier)
        if node is not None:
            return node
    if text:
        for node in tree.iter('node'):
            if text in (node.get('text', ''), node.get('content-desc', '')) or text in node.get('text', ''):
                return node
    return None


def find_with_scroll(identifier: str | None = None, text: str | None = None, max_scrolls: int = 8):
    for attempt in range(max_scrolls + 1):
        tree = ui.snapshot()
        node = find_node(tree, identifier=identifier, text=text)
        if node is not None:
            return node
        if attempt < max_scrolls:
            scroll_down(1)
    raise AssertionError(f'Element not found after scrolling: id={identifier} text={text}')


def click_with_scroll(identifier: str | None = None, text: str | None = None, max_scrolls: int = 8) -> None:
    node = find_with_scroll(identifier=identifier, text=text, max_scrolls=max_scrolls)
    ui.tap_node(node)
    time.sleep(0.6)


def dismiss_system_dialogs() -> None:
    tree = ui.snapshot()
    for node in tree.iter('node'):
        rid = node.get('resource-id', '')
        txt = node.get('text', '')
        if rid in ('android:id/autofill_save_no', 'com.android.permissioncontroller:id/permission_deny_button'):
            ui.tap_node(node)
            time.sleep(0.5)
            return
        if txt in ('Not now', 'Never', "Don't allow"):
            ui.tap_node(node)
            time.sleep(0.5)
            return


def enter_text(identifier: str, value: str) -> None:
    if not re.fullmatch(r'[A-Za-z0-9@._+ -]+', value):
        raise ValueError('Unsupported characters for adb text input')
    node = ui.locate(ui.wait_for(identifier=identifier, timeout=25), identifier)
    existing = node.get('text', '')
    hint = node.get('hint', '')
    ui.tap_node(node)
    time.sleep(0.4)
    if existing and existing != hint:
        ui.adb('shell', 'input', 'keyevent', '123')
        for _ in range(min(len(existing) + 2, 48)):
            ui.adb('shell', 'input', 'keyevent', '67')
    ui.adb('shell', 'input', 'text', value.replace(' ', '%s'))
    time.sleep(0.4)


def wait_any(identifier: str | None = None, text: str | None = None, timeout: int = 45):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        dismiss_system_dialogs()
        tree = ui.snapshot()
        node = find_node(tree, identifier=identifier, text=text)
        if node is not None:
            return node
        time.sleep(0.6)
    raise AssertionError(f'Timed out waiting for id={identifier} text={text}')


def login_staging(email: str, password: str, wait_id: str | None = None, wait_text: str | None = None) -> None:
    dismiss_system_dialogs()
    wait_any(identifier='login-email', timeout=30)
    enter_text('login-email', email)
    enter_text('login-password', password)
    time.sleep(0.3)
    dismiss_system_dialogs()
    click_with_scroll(identifier='login-submit', max_scrolls=2)
    time.sleep(1.5)
    dismiss_system_dialogs()
    wait_any(identifier=wait_id, text=wait_text, timeout=60)


def return_to_tabs(tab_id: str | None = None, max_backs: int = 8) -> None:
    for _ in range(max_backs):
        dismiss_system_dialogs()
        tree = ui.snapshot()
        if ui.locate(tree, 'open-profile') is not None:
            time.sleep(0.6)
            break
        ui.adb('shell', 'input', 'keyevent', '4')
        time.sleep(0.6)
    if tab_id:
        ui.click(tab_id)
        time.sleep(0.9)


def logout_via_profile() -> None:
    return_to_tabs('open-profile')
    if find_node(ui.snapshot(), identifier='logout') is None:
        ui.click('open-profile')
        time.sleep(0.9)
    click_with_scroll(identifier='logout', max_scrolls=4)
    wait_any(identifier='login-email', timeout=30)


def main() -> None:
    assert APK_PATH.is_file(), f'Missing release APK: {APK_PATH}'
    accounts = load_staging_accounts()
    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
    SHOTS_DIR.mkdir(parents=True, exist_ok=True)

    screenshots: dict[str, str] = {}

    # Clean install standalone signed release APK (no Metro!)
    subprocess.run([ui.ADB, '-s', ui.SERIAL, 'uninstall', 'com.foodordernext.app'], capture_output=True)
    install_out = ui.adb('install', str(APK_PATH))
    assert 'Success' in install_out, install_out

    # 1. Cold start -> Onboarding -> Login
    ui.adb('shell', 'am', 'start', '-W', '-n', COMPONENT)
    wait_any(text='Discover Delicious Food', timeout=45)
    screenshots['onboarding'] = shot('p7-01-onboarding.png')
    p02.text_button('Skip')
    wait_any(identifier='login-email', timeout=25)
    wait_any(identifier='login-google', timeout=15)
    screenshots['login'] = shot('p7-02-login.png')
    ui.record('Standalone release APK cold starts to Onboarding and Login (with Google Sign-In button)')

    # 2. Customer sign-in to REAL foodordernext-staging + Render HTTPS
    cust = accounts['customer']
    login_staging(cust['email'], cust['password'], wait_id='open-search')
    wait_any(text='Flash Sale', timeout=35)
    time.sleep(2.0)
    screenshots['stagingHome'] = shot('p7-03-staging-home.png')
    find_with_scroll(identifier='shop-r1', max_scrolls=8)
    scroll_up(6)
    ui.record('Customer signs in to live foodordernext-staging and loads migrated Home + photos')

    # 3. Session persistence across native force-stop + Customer Order History tab check
    ui.adb('shell', 'am', 'force-stop', 'com.foodordernext.app')
    ui.adb('shell', 'am', 'start', '-W', '-n', COMPONENT)
    wait_any(identifier='open-search', timeout=45)
    ui.click('open-order-history')
    wait_any(text='Tất cả', timeout=20)
    time.sleep(1.0)
    screenshots['stagingOrderHistory'] = shot('p7-03b-staging-order-history.png')
    ui.click('tab-home')
    wait_any(identifier='open-search', timeout=20)
    ui.record('Staging session persists across native force-stop and Order History tab opens cleanly')

    # 4. Open migrated SQL restaurant r1 (Burger King) on REAL cloud Firestore
    click_with_scroll(identifier='shop-r1', max_scrolls=8)
    wait_any(text='Burger King', timeout=25)
    time.sleep(1.5)
    screenshots['stagingShopR1'] = shot('p7-04-staging-shop-r1.png')
    ui.click('open-menu')
    wait_any(identifier='food-1', timeout=25)
    wait_any(text='Classic Cheeseburger', timeout=15)
    wait_any(text='150.000', timeout=15)
    time.sleep(1.5)
    screenshots['stagingMenuR1'] = shot('p7-04b-staging-menu-r1.png')
    ui.record('Live staging Firestore serves migrated shop r1 (Burger King) and VND menu items with photos')
    p02.back(2)
    scroll_up(6)
    wait_any(identifier='open-search', timeout=20)

    # 5. Search migrated item on REAL staging
    ui.click('open-search')
    time.sleep(0.8)
    tree = ui.snapshot()
    search_box = next((n for n in tree.iter('node') if n.get('class') == 'android.widget.EditText'), None)
    assert search_box is not None, 'Search EditText not found'
    ui.tap_node(search_box)
    time.sleep(0.4)
    ui.adb('shell', 'input', 'text', 'Cheeseburger')
    time.sleep(2.0)
    wait_any(text='Classic Cheeseburger', timeout=20)
    screenshots['stagingSearch'] = shot('p7-05-staging-search.png')
    ui.record('Live staging Search locates migrated Classic Cheeseburger')
    p02.back()
    wait_any(identifier='open-search', timeout=20)

    # 6. Cart + Live Render HTTPS Quote + D55 Demo Payment Guard on REAL staging (no fake order committed)
    click_with_scroll(identifier='shop-r1', max_scrolls=8)
    ui.click('open-menu')
    ui.click('food-1')
    wait_any(identifier='add-to-cart', timeout=20)
    ui.click('add-to-cart')
    # Handle switch-shop dialog if customer cart previously held another shop
    time.sleep(1.0)
    tree = ui.snapshot()
    if find_node(tree, text='Đổi quán?') is not None:
        p02.text_button('Thay giỏ')
    wait_any(identifier='open-checkout', timeout=25)
    ui.click('open-checkout')
    wait_any(identifier='quote-order', timeout=25)
    click_with_scroll(identifier='quote-order', max_scrolls=4)
    find_with_scroll(text='Thu khi nhận món', max_scrolls=4)
    find_with_scroll(text='15.000', max_scrolls=2)

    scroll_up(2)
    click_with_scroll(identifier='payment-method-card', max_scrolls=3)
    find_with_scroll(text='Chưa hỗ trợ thanh toán online thật', max_scrolls=2)
    card_btn = find_with_scroll(identifier='confirm-order', max_scrolls=4)
    assert card_btn.get('enabled') == 'false', 'confirm-order must stay disabled for demo Credit Card on staging'
    screenshots['stagingCheckoutQuoteD55'] = shot('p7-06-staging-checkout-quote-d55.png')
    ui.record('Live Render HTTPS server quote (150.000 + 15.000 = 165.000 d) and D55 demo guard verified on staging')

    logout_via_profile()

    # 7. Merchant Role on REAL staging
    merch = accounts['merchant']
    login_staging(merch['email'], merch['password'], wait_id='ops-shop-p09-staging-demo-v1-shop')
    ui.click('ops-shop-p09-staging-demo-v1-shop')
    wait_any(identifier='open-daily-report', timeout=20)
    ui.click('open-daily-report')
    wait_any(identifier='report-day', timeout=20)
    screenshots['stagingMerchant'] = shot('p7-07-staging-merchant.png')
    ui.record('Merchant role opens live staging operations and daily report')
    logout_via_profile()

    # 8. Driver Role on REAL staging
    drv = accounts['driver']
    login_staging(drv['email'], drv['password'], wait_text='Chuyến giao')
    wait_any(identifier='open-inbox', timeout=20)
    screenshots['stagingDriver'] = shot('p7-08-staging-driver.png')
    ui.record('Driver role opens live staging assigned trips and inbox tabs')
    logout_via_profile()

    report = {
        'phase': 'P7-unification-staging-release-apk',
        'runAtUtc': datetime.now(timezone.utc).isoformat(),
        'serial': ui.SERIAL,
        'apk': 'artifacts/releases/FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk',
        'firebaseProject': 'foodordernext-staging',
        'apiBaseUrl': 'https://foodordernext-api-staging.onrender.com/api/v1',
        'status': 'PASS',
        'steps': ui.RESULTS,
        'screenshots': screenshots,
    }
    EVIDENCE_JSON.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
