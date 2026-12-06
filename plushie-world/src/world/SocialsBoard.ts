import type * as THREE from 'three';
import { setFont } from '../i18n/canvasText.ts';
import { language } from '../i18n/language.ts';
import type { PhysicsSystem } from '../physics/PhysicsSystem.ts';
import { CMC_LOGO_PATH, CMC_LOGO_SIZE } from '../ui/cmcLogoPath.ts';
import { SOCIALS_BOARD } from './layout.ts';
import { CORAL, FOOTER, GOLD, GRAY, MARGIN, NIGHT, Panel, ROW, WHITE, type Area } from './Panel.ts';
import type { Press, Pressable } from './Pressable.ts';

export type SocialIconId = 'x' | 'community' | 'telegram' | 'telegram-bot' | 'instagram' | 'facebook' | 'reddit' | 'linkedin';

export interface SocialLink {
  id: SocialIconId;
  label: string;
  handle: string;
  url: string;
}

/** Official CoinMarketCap social channels. */
export const CMC_SOCIALS: readonly SocialLink[] = [
  { id: 'x', label: 'X (Twitter)', handle: '@CoinMarketCap', url: 'https://twitter.com/CoinMarketCap' },
  { id: 'community', label: 'Community', handle: 'coinmarketcap.com/community', url: 'https://coinmarketcap.com/community/profile/CoinMarketCap/' },
  { id: 'telegram', label: 'Telegram', handle: '@CoinMarketCapAnnouncements', url: 'https://t.me/CoinMarketCapAnnouncements' },
  { id: 'telegram-bot', label: 'Telegram Bot', handle: 'coinmarketcap.com/chatbot', url: 'https://coinmarketcap.com/chatbot/' },
  { id: 'instagram', label: 'Instagram', handle: '@coinmarketcap', url: 'https://www.instagram.com/coinmarketcap/' },
  { id: 'facebook', label: 'Facebook', handle: '/CoinMarketCap', url: 'https://www.facebook.com/CoinMarketCap' },
  { id: 'reddit', label: 'Reddit', handle: 'r/CoinMarketCap', url: 'https://www.reddit.com/r/CoinMarketCap/' },
  { id: 'linkedin', label: 'LinkedIn', handle: 'company/coinmarketcap', url: 'https://www.linkedin.com/company/coinmarketcap/' },
];

/** Official 24x24 vector paths. */
const X_PATH =
  'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z';
const TELEGRAM_PATH =
  'M20.665 3.717l-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434z';
const FACEBOOK_PATH =
  'M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2c-2.72 0-4.58 1.66-4.58 4.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V7.05c0-1.05.29-1.73 1.76-1.73z';
const LINKEDIN_N_PATH =
  'M9.48 8.78h3.11v1.57h.04c.43-.82 1.49-1.69 3.07-1.69 3.28 0 3.89 2.16 3.89 4.97v6.65h-3.24v-5.89c0-1.41-.03-3.22-1.96-3.22-1.96 0-2.26 1.53-2.26 3.12v5.99H9.48V8.78z';

const CARD_HOVER = '#264a6e';
const HEADER_HEIGHT = 128;
const GRID = { columns: 2, rows: 4, top: 156, gapX: 24, gapY: 22 };
const CARD_RADIUS = 20;
const ICON_SIZE = 124;
const ICON_RADIUS = 26;

interface CardButton extends Area {
  social: SocialLink;
  press: Press;
}

/** An interactive panel in the forecourt with clickable cards and official brand icons for all CoinMarketCap socials. */
export class SocialsBoard extends Panel implements Pressable {
  private readonly buttons: readonly CardButton[];
  private aimed: Press | null = null;

  constructor(scene: THREE.Scene, physics: PhysicsSystem) {
    super(scene, physics, SOCIALS_BOARD);
    this.buttons = this.buildButtons();
    language.follow(() => this.draw());
  }

  pressAt({ uv, face }: THREE.Intersection): Press | null {
    if (!uv || face?.normal.z !== 1) return null;
    const x = uv.x * this.width;
    const y = (1 - uv.y) * this.height;
    const button = this.buttons.find((area) => x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height);
    return button?.press ?? null;
  }

  setAimed(press: Press | null) {
    if (press === this.aimed) return;
    this.aimed = press;
    this.draw();
  }

  private buildButtons(): CardButton[] {
    const { columns, rows, top, gapX, gapY } = GRID;
    const cardWidth = (this.width - 2 * MARGIN - (columns - 1) * gapX) / columns;
    const cardHeight = (this.height - FOOTER - 24 - top - (rows - 1) * gapY) / rows;
    return CMC_SOCIALS.map((social, index) => ({
      x: MARGIN + (index % columns) * (cardWidth + gapX),
      y: top + Math.floor(index / columns) * (cardHeight + gapY),
      width: cardWidth,
      height: cardHeight,
      social,
      press: { label: social.label, url: social.url },
    }));
  }

  protected drawContent() {
    this.drawHeader();
    this.drawLine(HEADER_HEIGHT);
    for (const button of this.buttons) this.drawCard(button);
    this.writeNote(`${language.messages.openLink} ↗`);
  }

  private drawHeader() {
    const { context } = this;
    const title = language.messages.socials;
    setFont(context, title, 46);
    const maxTitleWidth = this.width - 2 * MARGIN - 96;
    const textWidth = Math.min(context.measureText(title).width, maxTitleWidth);
    const logoSize = 62;
    const gap = 18;
    const startX = (this.width - (logoSize + gap + textWidth)) / 2;
    const middleY = HEADER_HEIGHT / 2;

    this.drawBadgeBackground(startX, middleY - logoSize / 2, logoSize, 16, '#3861FB');
    this.drawPath(CMC_LOGO_PATH, CMC_LOGO_SIZE, startX, middleY - logoSize / 2, logoSize, 0.72, WHITE);
    this.write(title, startX + logoSize + gap, middleY, 46, WHITE, 'left', maxTitleWidth);
  }

  private drawCard({ social, press, x, y, width, height }: CardButton) {
    const { context } = this;
    const isAimed = press === this.aimed;

    // Card container.
    context.save();
    context.fillStyle = isAimed ? CARD_HOVER : ROW;
    context.beginPath();
    context.roundRect(x, y, width, height, CARD_RADIUS);
    context.fill();
    context.strokeStyle = isAimed ? CORAL : '#284a6b';
    context.lineWidth = isAimed ? 5 : 2;
    context.stroke();
    context.restore();

    // Official brand icon badge.
    const pad = (height - ICON_SIZE) / 2;
    const iconX = x + pad;
    const iconY = y + pad;
    this.drawSocialIcon(social.id, iconX, iconY, ICON_SIZE);

    // Label, handle, and external-link arrow.
    const textLeft = iconX + ICON_SIZE + 22;
    const textWidth = x + width - textLeft - 24;
    const middleY = y + height / 2;
    this.write(social.label, textLeft, middleY - 22, 34, isAimed ? GOLD : WHITE, 'left', textWidth - 32);
    this.write(social.handle, textLeft, middleY + 24, 22, isAimed ? WHITE : GRAY, 'left', textWidth);
    this.write('↗', x + width - 22, y + 32, 30, isAimed ? CORAL : GRAY, 'right');
  }

  private drawSocialIcon(id: SocialIconId, x: number, y: number, size: number) {
    const { context } = this;
    switch (id) {
      case 'x': {
        this.drawBadgeBackground(x, y, size, ICON_RADIUS, '#0a0d12', '#3c536a');
        this.drawPath(X_PATH, 24, x, y, size, 0.56, WHITE);
        break;
      }
      case 'community': {
        const grad = context.createLinearGradient(x, y, x + size, y + size);
        grad.addColorStop(0, '#4c75ff');
        grad.addColorStop(1, '#2547d6');
        this.drawBadgeBackground(x, y, size, ICON_RADIUS, grad);
        this.drawPath(CMC_LOGO_PATH, CMC_LOGO_SIZE, x, y, size, 0.68, WHITE);
        break;
      }
      case 'telegram': {
        const grad = context.createLinearGradient(x, y, x, y + size);
        grad.addColorStop(0, '#37aee2');
        grad.addColorStop(1, '#1e96c8');
        this.drawBadgeBackground(x, y, size, ICON_RADIUS, grad);
        this.drawPath(TELEGRAM_PATH, 24, x - size * 0.02, y, size, 0.64, WHITE);
        break;
      }
      case 'telegram-bot': {
        const grad = context.createLinearGradient(x, y, x + size, y + size);
        grad.addColorStop(0, '#29b6f6');
        grad.addColorStop(1, '#0d6efd');
        this.drawBadgeBackground(x, y, size, ICON_RADIUS, grad);
        this.drawTelegramBotIcon(x, y, size);
        break;
      }
      case 'instagram': {
        const grad = context.createRadialGradient(x + size * 0.25, y + size * 0.95, size * 0.05, x + size * 0.5, y + size * 0.5, size * 1.1);
        grad.addColorStop(0, '#feda75');
        grad.addColorStop(0.28, '#fa7e1e');
        grad.addColorStop(0.55, '#d62976');
        grad.addColorStop(0.8, '#962fbf');
        grad.addColorStop(1, '#4f5bd5');
        this.drawBadgeBackground(x, y, size, ICON_RADIUS, grad);
        this.drawInstagramIcon(x, y, size);
        break;
      }
      case 'facebook': {
        this.drawBadgeBackground(x, y, size, ICON_RADIUS, '#1877F2');
        this.drawPath(FACEBOOK_PATH, 24, x, y + size * 0.04, size, 0.72, WHITE);
        break;
      }
      case 'reddit': {
        this.drawBadgeBackground(x, y, size, ICON_RADIUS, '#FF4500');
        this.drawRedditIcon(x, y, size);
        break;
      }
      case 'linkedin': {
        this.drawBadgeBackground(x, y, size, ICON_RADIUS, '#0A66C2');
        this.drawLinkedInIcon(x, y, size);
        break;
      }
    }
  }

  private drawBadgeBackground(x: number, y: number, size: number, radius: number, fill: string | CanvasGradient, border?: string) {
    const { context } = this;
    context.save();
    context.fillStyle = fill;
    context.beginPath();
    context.roundRect(x, y, size, size, radius);
    context.fill();
    if (border) {
      context.strokeStyle = border;
      context.lineWidth = 3;
      context.stroke();
    }
    context.restore();
  }

  private drawPath(svgPath: string, viewBox: number, x: number, y: number, size: number, scaleShare: number, color: string) {
    const { context } = this;
    const scale = (size * scaleShare) / viewBox;
    const offset = (size - viewBox * scale) / 2;
    context.save();
    context.translate(x + offset, y + offset);
    context.scale(scale, scale);
    context.fillStyle = color;
    context.fill(new Path2D(svgPath));
    context.restore();
  }

  /** Clean vector Instagram camera mark in white. */
  private drawInstagramIcon(x: number, y: number, size: number) {
    const { context } = this;
    const cx = x + size / 2;
    const cy = y + size / 2;
    const box = size * 0.6;
    const stroke = size * 0.068;
    context.save();
    context.strokeStyle = WHITE;
    context.lineWidth = stroke;
    context.beginPath();
    context.roundRect(cx - box / 2, cy - box / 2, box, box, box * 0.28);
    context.stroke();
    context.beginPath();
    context.arc(cx, cy, box * 0.24, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = WHITE;
    context.beginPath();
    context.arc(cx + box * 0.27, cy - box * 0.27, stroke * 0.62, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** Clean vector Reddit Snoo head in white with orange-red eyes & smile. */
  private drawRedditIcon(x: number, y: number, size: number) {
    const { context } = this;
    const cx = x + size / 2;
    const cy = y + size * 0.56;
    const u = size / 100;
    context.save();
    // Antenna stem & ball.
    context.strokeStyle = WHITE;
    context.lineWidth = 5.5 * u;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(cx, cy - 22 * u);
    context.lineTo(cx + 6 * u, cy - 38 * u);
    context.lineTo(cx + 21 * u, cy - 34 * u);
    context.stroke();
    context.fillStyle = WHITE;
    context.beginPath();
    context.arc(cx + 24 * u, cy - 33 * u, 6.2 * u, 0, Math.PI * 2);
    context.fill();
    // Ears.
    for (const side of [-1, 1]) {
      context.beginPath();
      context.arc(cx + side * 29 * u, cy - 3 * u, 8.5 * u, 0, Math.PI * 2);
      context.fill();
    }
    // Head oval.
    context.beginPath();
    context.ellipse(cx, cy + 2 * u, 30 * u, 22 * u, 0, 0, Math.PI * 2);
    context.fill();
    // Eyes.
    context.fillStyle = '#FF4500';
    for (const side of [-1, 1]) {
      context.beginPath();
      context.arc(cx + side * 11.5 * u, cy - 1 * u, 5.2 * u, 0, Math.PI * 2);
      context.fill();
    }
    // Smile.
    context.strokeStyle = '#FF4500';
    context.lineWidth = 4.2 * u;
    context.beginPath();
    context.arc(cx, cy + 4 * u, 13 * u, 0.22 * Math.PI, 0.78 * Math.PI);
    context.stroke();
    context.restore();
  }

  /** Clean vector LinkedIn "in" monogram in white. */
  private drawLinkedInIcon(x: number, y: number, size: number) {
    const { context } = this;
    const scale = (size * 0.74) / 24;
    const offset = (size - 24 * scale) / 2;
    context.save();
    context.translate(x + offset, y + offset);
    context.scale(scale, scale);
    context.fillStyle = WHITE;
    // Dot and stem of "i".
    context.beginPath();
    context.arc(5.34, 5.26, 1.88, 0, Math.PI * 2);
    context.fill();
    context.fillRect(3.72, 8.78, 3.24, 11.5);
    // Letter "n".
    context.fill(new Path2D(LINKEDIN_N_PATH));
    context.restore();
  }

  /** Friendly robot head + Telegram paper-plane corner badge for CoinMarketCap's Telegram Bot. */
  private drawTelegramBotIcon(x: number, y: number, size: number) {
    const { context } = this;
    const cx = x + size * 0.48;
    const cy = y + size * 0.54;
    const u = size / 100;
    context.save();
    // Antenna.
    context.strokeStyle = WHITE;
    context.lineWidth = 5 * u;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(cx, cy - 22 * u);
    context.lineTo(cx, cy - 34 * u);
    context.stroke();
    context.fillStyle = WHITE;
    context.beginPath();
    context.arc(cx, cy - 36 * u, 5.5 * u, 0, Math.PI * 2);
    context.fill();
    // Side ears.
    for (const side of [-1, 1]) {
      context.beginPath();
      context.roundRect(cx + side * 30 * u - 4 * u, cy - 9 * u, 8 * u, 18 * u, 4 * u);
      context.fill();
    }
    // Rounded head.
    context.beginPath();
    context.roundRect(cx - 27 * u, cy - 22 * u, 54 * u, 42 * u, 13 * u);
    context.fill();
    // Visor screen.
    context.fillStyle = NIGHT;
    context.beginPath();
    context.roundRect(cx - 20 * u, cy - 13 * u, 40 * u, 21 * u, 8 * u);
    context.fill();
    // Glowing bot eyes.
    context.fillStyle = '#38d9ff';
    for (const side of [-1, 1]) {
      context.beginPath();
      context.arc(cx + side * 9 * u, cy - 2.5 * u, 4.5 * u, 0, Math.PI * 2);
      context.fill();
    }
    // Mini Telegram badge at bottom-right.
    const badgeR = 17 * u;
    const bx = x + size - badgeR - 7 * u;
    const by = y + size - badgeR - 7 * u;
    context.fillStyle = '#26A5E4';
    context.strokeStyle = WHITE;
    context.lineWidth = 3.5 * u;
    context.beginPath();
    context.arc(bx, by, badgeR, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.restore();
    this.drawPath(TELEGRAM_PATH, 24, bx - badgeR, by - badgeR, badgeR * 2, 0.62, WHITE);
  }
}
