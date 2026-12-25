import { en } from '../../i18n/en';
import { dateIn } from '../../lib/days';
import { OWNERS, QUESTION_KINDS } from '../schema';
import { make } from './dom';
import { EntryView, PriceField, setField, type ViewProps } from './entry-view';
import { type LineAttrs, setItem } from './lines';

const t = en.editor;

const select = (label: string, options: Record<string, string>, values: readonly string[]) =>
  make(
    'select',
    { className: 'item-field', ariaLabel: label },
    ...values.map((value) => make('option', { value, textContent: options[value] ?? value })),
  );

/** One scope item, with its date and its price. */
export class ItemView extends EntryView {
  private readonly date = this.dateField('dueOn', t.scope.date);
  private readonly noDate = make('span', { textContent: t.scope.noDate, className: 'soft' });
  private readonly price = new PriceField(
    this.editor,
    this.money,
    () => this.attrs,
    t.scope.price,
    t.scope.addPrice,
  );
  private readonly included = make('strong', { textContent: t.scope.included });

  constructor(props: ViewProps) {
    super(props);
    const { input, error } = this.price;
    this.fields.append(this.date, this.noDate, input, this.included, error);
    this.show();
  }

  protected beforeUpdate(next: LineAttrs) {
    this.price.beforeUpdate(next);
  }

  protected show() {
    const { id, isIncluded, dueOn, isUndated } = this.attrs;
    this.dom.dataset.line = id;
    this.date.hidden = isUndated;
    this.noDate.hidden = !isUndated;
    this.price.input.hidden = isIncluded;
    this.included.hidden = !isIncluded;
    setField(this.date, dueOn ?? '');
    this.date.classList.toggle('is-missing', !dueOn);
    this.price.show();
  }
}

/** One question. The choices are lines in one field, so that adding one is only Enter. */
export class QuestionView extends EntryView {
  private readonly kind = select(t.questions.kind, t.questions.kinds, QUESTION_KINDS);
  private readonly choices = make('textarea', {
    className: 'input item-choices',
    rows: 3,
    maxLength: 2000,
    ariaLabel: t.questions.choices,
    placeholder: t.questions.choices,
  });

  constructor(props: ViewProps) {
    super(props);
    this.connectList(this.kind, 'kind', (value) => QUESTION_KINDS.find((kind) => kind === value));
    this.connect(this.choices, 'choices', (text) => text);
    this.dom.classList.add('item-wide');
    this.fields.append(this.kind, this.choices);
    this.show();
  }

  protected show() {
    const { id, kind, choices } = this.attrs;
    this.dom.dataset.line = id;
    this.choices.hidden = kind !== 'one' && kind !== 'many';
    if (this.kind.value !== kind) this.kind.value = kind;
    setField(this.choices, choices);
  }
}

/** One option. The day of the price fills itself, because somebody looked at the price then. */
export class OptionView extends EntryView {
  private readonly price = new PriceField(
    this.editor,
    this.money,
    () => this.attrs,
    t.options.price,
    t.options.addPrice,
    (price) =>
      setItem(this.editor, this.attrs.id, { checkedOn: price === null ? null : dateIn(undefined) }),
  );
  private readonly note = make('span', { className: 'soft', textContent: t.options.eachMonth });

  constructor(props: ViewProps) {
    super(props);
    this.fields.classList.add('item-one');
    this.fields.append(this.price.input, this.note, this.price.error);
    this.show();
  }

  protected beforeUpdate(next: LineAttrs) {
    this.price.beforeUpdate(next);
  }

  protected show() {
    this.dom.dataset.line = this.attrs.id;
    this.price.show();
  }
}

/** One point of the checklist, with the person who does it and a date. */
export class TaskView extends EntryView {
  private readonly owner = select(t.checklist.owner, t.checklist.owners, OWNERS);
  private readonly date = this.dateField('dueOn', t.checklist.date);

  constructor(props: ViewProps) {
    super(props);
    this.connectList(this.owner, 'owner', (value) => OWNERS.find((owner) => owner === value));
    this.fields.append(this.owner, this.date);
    this.show();
  }

  protected show() {
    const { id, owner, dueOn } = this.attrs;
    this.dom.dataset.line = id;
    if (this.owner.value !== owner) this.owner.value = owner;
    setField(this.date, dueOn ?? '');
  }
}
