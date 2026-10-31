import { prefersReducedMotion, warn } from '../env';
import { isSafeMediaUrl } from '../engine/validate';
import { renderIcon } from '../icons/render';
import type {
  ContentFields,
  ContentPage,
  IconSpec,
  MediaSpec,
  StepAction,
  StepInfo,
  Tour,
  TourState,
} from '../types';
import { h, uid } from './h';

type Cleanup = () => void;

export interface CardView {
  element: HTMLElement;
  arrow: HTMLElement;
  /** Re-renders the page section for a new page index. */
  setPage(pageIndex: number): void;
  setPending(pending: boolean): void;
  destroy(): void;
}

interface CardOptions {
  doc: Document;
  tour: Tour;
  step: StepInfo;
  state: TourState;
  modal: boolean;
}

/**
 * Builds a guide card for one step. Single content cards (Pattern B) render one content
 * block; multi content cards (Pattern C) add a page section with its own pager, separate from
 * the tour navigation in the footer.
 */
export function buildCard({ doc, tour, step, state, modal }: CardOptions): CardView {
  const { labels, icons } = tour.options;
  const opts = tour.options;
  const content = step.config.content ?? {};
  const pages: readonly ContentPage[] | null =
    'pages' in content && content.pages ? content.pages : null;
  const isLast = state.stepIndex === state.stepCount - 1;
  const cleanups: Cleanup[] = [];
  let pageCleanups: Cleanup[] = [];

  const titleId = uid('tv-title');
  const progressId = uid('tv-progress');
  const pageDescriptionId = uid('tv-desc');

  const icon = (
    spec: IconSpec | undefined,
    className: string,
    bucket: Cleanup[],
  ): HTMLElement | null => {
    if (!spec) return null;
    const rendered = renderIcon(doc, spec, icons, className);
    if (!rendered) return null;
    bucket.push(rendered.cleanup);
    return rendered.element;
  };

  const button = (
    label: string,
    className: string,
    onClick: () => void,
    extra: { iconName?: string; iconOnly?: boolean; iconAfter?: boolean } = {},
  ): HTMLButtonElement => {
    const iconEl = extra.iconName ? icon(extra.iconName, 'tv-icon', cleanups) : null;
    const text = extra.iconOnly ? null : h(doc, 'span', { text: label });
    return h(
      doc,
      'button',
      {
        class: `tv-btn ${className}`,
        attrs: { type: 'button', 'aria-label': extra.iconOnly ? label : undefined },
        on: { click: onClick },
      },
      extra.iconAfter ? [text, iconEl] : [iconEl, text],
    );
  };

  /* Header: icon, category, close ------------------------------------------------------------ */
  const multiTitle = pages ? content.title : undefined;
  const category = content.category;
  const headerIcon = icon(content.icon, 'tv-card__icon', cleanups);
  const header =
    headerIcon || category
      ? h(doc, 'div', { class: 'tv-card__header' }, [
          headerIcon,
          category ? h(doc, 'span', { class: 'tv-card__category', text: category }) : null,
        ])
      : null;

  const close = opts.showClose
    ? button(labels.close, 'tv-card__close tv-btn--icon', () => tour.close('button'), {
        iconName: 'tv-close',
        iconOnly: true,
      })
    : null;

  // In a multi page card the card title is the dialog name and page titles are h3s.
  const cardTitle = pages
    ? multiTitle
      ? h(doc, 'h2', { class: 'tv-card__title', attrs: { id: titleId }, text: multiTitle })
      : null
    : null;

  /* Page section ------------------------------------------------------------------------------ */
  const pageHost = h(doc, 'div', { class: 'tv-card__page' });
  const pager = pages && pages.length > 1 ? buildPager() : null;

  function renderFields(
    fields: ContentFields,
    pageIndex: number,
    titleAsHeading: 'h2' | 'h3',
  ): Node[] {
    const nodes: Node[] = [];
    const pageIcon = pages ? icon(fields.icon, 'tv-card__page-icon', pageCleanups) : null;
    if (fields.title) {
      const heading = h(
        doc,
        titleAsHeading,
        {
          class: titleAsHeading === 'h2' ? 'tv-card__title' : 'tv-card__page-title',
          attrs: titleAsHeading === 'h2' ? { id: titleId } : undefined,
        },
        [pageIcon, h(doc, 'span', { text: fields.title })],
      );
      nodes.push(heading);
    } else if (pageIcon) {
      nodes.push(pageIcon);
    }
    if (fields.description) {
      nodes.push(
        h(doc, 'p', {
          class: 'tv-card__description',
          attrs: { id: pageDescriptionId },
          text: fields.description,
        }),
      );
    }
    if (fields.media) {
      const media = renderMedia(doc, fields.media);
      if (media) nodes.push(media);
    }
    if (fields.render) {
      const container = h(doc, 'div', { class: 'tv-card__custom' });
      try {
        const cleanup = fields.render({ container, tour, step, pageIndex });
        if (typeof cleanup === 'function') pageCleanups.push(cleanup);
      } catch (error) {
        warn(`custom content of step "${step.id}" threw: ${String(error)}`);
      }
      nodes.push(container);
    }
    if (fields.actions?.length) {
      nodes.push(
        h(
          doc,
          'div',
          { class: 'tv-card__actions' },
          fields.actions.map((action) => renderAction(action, pageIndex)),
        ),
      );
    }
    return nodes;
  }

  function renderAction(action: StepAction, pageIndex: number): HTMLButtonElement {
    const variant = action.variant ?? 'secondary';
    const iconEl = action.icon ? icon(action.icon, 'tv-icon', pageCleanups) : null;
    return h(
      doc,
      'button',
      {
        class: `tv-btn tv-btn--${variant}`,
        attrs: { type: 'button', 'data-action': action.id ?? action.action },
        on: {
          click: () => {
            if (action.action) return void runBuiltin(tour, action.action);
            try {
              const result = action.onClick?.({ tour, step, pageIndex });
              if (result && typeof result.then === 'function') {
                result.then(undefined, (error: unknown) =>
                  warn(`action "${action.label}" failed: ${String(error)}`),
                );
              }
            } catch (error) {
              warn(`action "${action.label}" threw: ${String(error)}`);
            }
          },
        },
      },
      [iconEl, h(doc, 'span', { text: action.label })],
    );
  }

  function buildPager() {
    const count = pages?.length ?? 0;
    const prev = button(
      labels.previousPage,
      'tv-pager__btn tv-btn--icon',
      () => tour.previousPage(),
      {
        iconName: 'tv-page-previous',
        iconOnly: true,
      },
    );
    const next = button(labels.nextPage, 'tv-pager__btn tv-btn--icon', () => tour.nextPage(), {
      iconName: 'tv-page-next',
      iconOnly: true,
    });
    const dots = h(
      doc,
      'div',
      { class: 'tv-pager__dots', attrs: { 'aria-hidden': 'true' } },
      Array.from({ length: count }, () => h(doc, 'span', { class: 'tv-pager__dot' })),
    );
    const status = h(doc, 'span', { class: 'tv-sr-only' });
    const element = h(
      doc,
      'div',
      { class: 'tv-pager', attrs: { role: 'group', 'aria-label': labels.pages } },
      [prev, dots, status, next],
    );
    return {
      element,
      update(index: number) {
        // aria-disabled (not disabled) keeps focus on the button at either end.
        prev.setAttribute('aria-disabled', String(index === 0));
        next.setAttribute('aria-disabled', String(index === count - 1));
        Array.from(dots.children).forEach((dot, i) =>
          dot.toggleAttribute('data-active', i === index),
        );
        status.textContent = labels.pageProgress(index + 1, count);
      },
    };
  }

  function setPage(pageIndex: number): void {
    for (const cleanup of pageCleanups.splice(0)) safe(cleanup);
    pageCleanups = [];
    const fields: ContentFields = pages ? (pages[pageIndex] ?? {}) : (content as ContentFields);
    const heading = pages ? (multiTitle ? 'h3' : 'h2') : 'h2';
    pageHost.replaceChildren(...renderFields(fields, pageIndex, heading));
    pageHost.dataset.page = String(pageIndex);
    pager?.update(pageIndex);
    const hasTitle = Boolean(cardTitle) || Boolean(fields.title);
    if (hasTitle) {
      element.setAttribute('aria-labelledby', titleId);
      element.removeAttribute('aria-label');
    } else {
      element.removeAttribute('aria-labelledby');
      element.setAttribute('aria-label', labels.dialog);
    }
    const describedBy = [
      fields.description ? pageDescriptionId : '',
      opts.showProgress ? progressId : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (describedBy) element.setAttribute('aria-describedby', describedBy);
    else element.removeAttribute('aria-describedby');
  }

  /* Footer: tour progress and tour navigation ------------------------------------------------- */
  const showPrevious = opts.showPrevious && state.stepIndex > 0;
  const progressText =
    opts.showProgress && state.stepCount > 1
      ? h(doc, 'span', {
          class: 'tv-card__progress',
          attrs: { id: progressId },
          text: labels.stepProgress(state.stepIndex + 1, state.stepCount),
        })
      : null;
  const nextButton = button(
    isLast ? labels.done : labels.next,
    'tv-btn--primary tv-card__next',
    () => void tour.next(),
    { iconName: isLast ? 'tv-done' : 'tv-next', iconAfter: true },
  );
  const footer = h(doc, 'div', { class: 'tv-card__footer' }, [
    progressText,
    h(doc, 'div', { class: 'tv-card__nav' }, [
      opts.showSkip && !isLast
        ? button(labels.skip, 'tv-btn--ghost tv-card__skip', () => tour.skip())
        : null,
      showPrevious
        ? button(labels.previous, 'tv-btn--secondary tv-card__previous', () => void tour.previous())
        : null,
      nextButton,
    ]),
  ]);

  const progressBar =
    opts.showProgress && state.stepCount > 1
      ? h(doc, 'div', { class: 'tv-card__chrome', attrs: { 'aria-hidden': 'true' } }, [
          h(doc, 'div', { class: 'tv-card__progressbar' }, [
            h(doc, 'div', {
              class: 'tv-card__progressbar-fill',
              attrs: { style: `width:${((state.stepIndex + 1) / state.stepCount) * 100}%` },
            }),
          ]),
        ])
      : null;

  const arrow = h(doc, 'div', { class: 'tv-card__arrow', attrs: { 'aria-hidden': 'true' } });
  const element = h(
    doc,
    'div',
    {
      class: ['tv-card', step.config.className].filter(Boolean).join(' '),
      attrs: {
        role: 'dialog',
        'aria-modal': modal ? 'true' : 'false',
        tabindex: '-1',
        'data-step-id': step.id,
        'data-multipage': pages ? 'true' : undefined,
      },
    },
    [
      progressBar,
      h(doc, 'div', { class: 'tv-card__scroll' }, [header, cardTitle, pageHost, pager?.element]),
      footer,
      close,
      arrow,
    ],
  );

  setPage(state.pageIndex);

  return {
    element,
    arrow,
    setPage,
    setPending(pending) {
      element.toggleAttribute('aria-busy', pending);
      nextButton.toggleAttribute('data-pending', pending);
    },
    destroy() {
      for (const cleanup of pageCleanups.splice(0)) safe(cleanup);
      for (const cleanup of cleanups.splice(0)) safe(cleanup);
      element.remove();
    },
  };
}

function runBuiltin(tour: Tour, action: NonNullable<StepAction['action']>): void {
  switch (action) {
    case 'next':
      void tour.next();
      break;
    case 'previous':
      void tour.previous();
      break;
    case 'complete':
      tour.complete();
      break;
    case 'skip':
      tour.skip();
      break;
    case 'close':
      tour.close('button');
      break;
    case 'nextPage':
      tour.nextPage();
      break;
    case 'previousPage':
      tour.previousPage();
      break;
  }
}

function renderMedia(doc: Document, media: MediaSpec): HTMLElement | null {
  if (!isSafeMediaUrl(media.src, media.type)) {
    warn(`refusing unsafe media URL "${media.src}"`);
    return null;
  }
  if (media.type === 'image') {
    return h(doc, 'div', { class: 'tv-card__media' }, [
      h(doc, 'img', {
        attrs: {
          src: media.src,
          alt: media.alt,
          width: media.width,
          height: media.height,
          loading: 'lazy',
          decoding: 'async',
        },
      }),
    ]);
  }
  const autoplay = media.autoplay === true && !prefersReducedMotion();
  const poster = media.poster && isSafeMediaUrl(media.poster, 'image') ? media.poster : undefined;
  const video = h(doc, 'video', {
    attrs: {
      src: media.src,
      poster,
      'aria-label': media.label,
      controls: true,
      playsinline: true,
      preload: 'metadata',
      autoplay,
      loop: media.loop === true,
    },
  });
  // Browsers only allow autoplay for muted video, and only the property (not the attribute)
  // reliably sets the muted state on a script created element.
  video.muted = autoplay;
  return h(doc, 'div', { class: 'tv-card__media' }, [video]);
}

function safe(fn: Cleanup): void {
  try {
    fn();
  } catch (error) {
    warn(`cleanup threw: ${String(error)}`);
  }
}
