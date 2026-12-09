import { useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { Db } from '../db';
import { Choice, FieldGroup, TextField, Toggle } from '../ui/fields';
import { Button, Tappable, styles as parts } from '../ui/parts';
import { useColours } from '../ui/theme';
import { lineHeight, radius, size, space, type } from '../ui/tokens';
import { BRAND_COLOURS, PAPER, parseColour, textColourFor } from './colour';
import { dateFromParts, longDate, MONTHS, todayAt, type PlainDate } from '../dates';
import { fileText, fileUri, keepSignature, pickPicture } from './files';
import { PERIOD_CHOICES, periodLabel, type PeriodSetting } from './period';
import { SalesBeforeStartForm, saveSalesTexts, salesTexts } from '../opening/screens/OpeningParts';
import { SignaturePad } from './SignaturePad';
import {
  businessDetails,
  choosePeriod,
  DOCUMENT_TYPES,
  documentCounters,
  emptyBusiness,
  FONTS,
  formatNumber,
  nextNumber,
  pendingPeriod,
  periodSetting,
  problemsWith,
  saveBusinessDetails,
  setStartDate,
  setStartingNumber,
  SetupError,
  startDate,
  startDateLocked,
  type BusinessDetails,
  type DocumentType,
  type FontName,
} from './store';
import { saveUser, setSignature, theUser, userProblems, type UserDetails } from './user';
import { businessSetUpProblems, saveYou, saveYourBusiness } from './finishing';
import { MoreDetailsRow, MoreDetailsSheet, useMoreDetails, type MoreDetails } from '../ui/MoreDetails';
import { SmallButton } from '../ui/forms';
import { untagged, type Phone } from '../people/phones';
import { clearFixed, stepProblems, type StepId } from './wizard';

// The setup forms. The wizard shows them one step at a time; Settings shows
// the same forms on its own pages. `useSetupForm` holds what the User typed and
// saves a step when they move on.

export const today = (): PlainDate => todayAt(Date.now());

type Errors = Record<string, string>;
const BUSINESS_STEPS: readonly StepId[] = ['name', 'look', 'payment', 'signature'];

function message(e: unknown): string {
  if (e instanceof SetupError) return e.message;
  throw e;
}

export function useSetupForm(db: Db) {
  const [business, setBusiness] = useState<BusinessDetails>(() => businessDetails(db) ?? emptyBusiness());
  const [numbers, setNumbers] = useState<Record<DocumentType, string>>(() => {
    const out = {} as Record<DocumentType, string>;
    for (const c of documentCounters(db)) out[c.type] = String(c.startingNumber);
    return out;
  });
  const [start, setStart] = useState(() => {
    const [y, m, d] = startDate(db).split('-');
    return { day: String(Number(d)), month: String(Number(m)), year: y! };
  });
  const [period, setPeriod] = useState<PeriodSetting>(() => pendingPeriod(db, today())?.setting ?? periodSetting(db, today()));
  // The 12 months before the Start date; read again when the Start date moves.
  const [sales, setSales] = useState<Record<string, string>>(() => salesTexts(db));
  const [user, setUser] = useState<UserDetails>(
    () => theUser(db) ?? { name: '', phones: [untagged('')], position: '', signatureFileId: null },
  );
  const [validDays, setValidDays] = useState(() => String(business.quotationValidDays));
  // The open form's More details, so Save can open it at a field left wrong.
  const moreRef = useRef<MoreDetails | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  const edit = (change: Partial<BusinessDetails>) => {
    setBusiness((b) => ({ ...b, ...change }));
    // An error goes once its field is typed in again; Next checks it afresh.
    setErrors((e) => clearFixed(e, change));
  };

  function saveBusiness(problems: Errors): boolean {
    if (Object.keys(problems).length) {
      setErrors(problems);
      return false;
    }
    try {
      saveBusinessDetails(db, business, today());
    } catch (e) {
      setErrors({ form: message(e) });
      return false;
    }
    return true;
  }

  /** Checks and saves one step. False, with the errors shown, if something must be fixed first. */
  function commit(step: StepId | 'allBusiness'): boolean {
    setErrors({});
    if (step === 'allBusiness') return saveBusiness(problemsWith(business));
    if (step === 'business' || step === 'contact') {
      const problems = businessSetUpProblems(business) as Errors;
      if (Object.keys(problems).length) {
        setErrors(problems);
        return false;
      }
      try {
        saveYourBusiness(db, business, today());
      } catch (e) {
        setErrors({ form: message(e) });
        return false;
      }
      return true;
    }
    if (step === 'you') {
      // The signature is kept as soon as it is drawn; Save keeps the rest.
      const current = { ...user, signatureFileId: theUser(db)?.signatureFileId ?? null };
      try {
        saveYou(db, current, today());
      } catch (e) {
        setErrors(userErrors(current) ?? { form: message(e) });
        return false;
      }
      return true;
    }
    if (step === 'validity') {
      const days = /^\d+$/.test(validDays.trim()) ? Number(validDays.trim()) : NaN;
      const next = { ...business, quotationValidDays: days };
      const problems = stepProblems('validity', next);
      if (Object.keys(problems).length) {
        setErrors(problems);
        return false;
      }
      setBusiness(next);
      try {
        saveBusinessDetails(db, next, today());
      } catch (e) {
        setErrors({ form: message(e) });
        return false;
      }
      return true;
    }
    if (BUSINESS_STEPS.includes(step)) return saveBusiness(stepProblems(step, business));
    if (step === 'numbers') {
      const found: Errors = {};
      for (const c of documentCounters(db)) {
        if (c.locked) continue;
        const text = numbers[c.type].trim();
        const n = /^\d+$/.test(text) ? Number(text) : NaN;
        try {
          if (n !== c.startingNumber) setStartingNumber(db, c.type, n);
        } catch (e) {
          found[c.type] = message(e);
        }
      }
      setErrors(found);
      return Object.keys(found).length === 0;
    }
    if (step === 'start') {
      const date = dateFromParts(start.day, start.month, start.year);
      if (!date) {
        setErrors({ start: 'Enter a real day, such as 1 11 2026 for 1 November 2026.' });
        return false;
      }
      try {
        setStartDate(db, date, today());
      } catch (e) {
        setErrors({ start: message(e) });
        return false;
      }
      setSales(salesTexts(db));
      return true;
    }
    if (step === 'presales') {
      const found = saveSalesTexts(db, sales);
      setErrors(found);
      return Object.keys(found).length === 0;
    }
    if (step === 'period') {
      try {
        choosePeriod(db, period, today());
      } catch (e) {
        setErrors({ period: message(e) });
        return false;
      }
      return true;
    }
    return true;
  }

  const editUser = (change: Partial<UserDetails>) => {
    setUser((u) => ({ ...u, ...change }));
    setErrors((e) => clearFixed(e, change));
  };

  return {
    db, moreRef, business, edit, user, editUser, validDays, setValidDays, numbers, setNumbers, start, setStart, period, setPeriod, sales, setSales, errors, setErrors, commit,
  };
}

export type SetupForm = ReturnType<typeof useSetupForm>;

/** The User's problems by field, with a phone's problem on its own field. */
function userErrors(u: UserDetails): Errors | null {
  const p = userProblems(u);
  return Object.keys(p).length ? p : null;
}

/** Plain words under a step's question. */
export function Lead({ children }: { children: string }) {
  const c = useColours();
  return <Text style={[parts.body, { color: c.label }]}>{children}</Text>;
}

/** A problem that is not about one field, read out when it appears. */
export function FormError({ text }: { text?: string }) {
  const c = useColours();
  return (
    <Text accessibilityLiveRegion="polite" style={[local.error, { color: c.bad }]}>
      {text ? `! ${text}` : ''}
    </Text>
  );
}

// --- Business details ---

/** A list of phone numbers: one field each, then "Add another number". */
function PhoneFields({
  phones,
  onChange,
  errors,
}: {
  phones: Phone[];
  onChange: (phones: Phone[]) => void;
  errors: Errors;
}) {
  const shown = phones.length ? phones : [untagged('')];
  return (
    <>
      {shown.map((ph, i) => (
        <TextField
          key={i}
          label={i === 0 ? 'Phone' : `Phone ${i + 1}`}
          value={ph.number}
          keyboardType="phone-pad"
          onChange={(t) => onChange(shown.map((x, j) => (j === i ? { ...x, number: t } : x)))}
          error={errors[`phones.${i}`] ?? (i === 0 ? errors.phones : undefined)}
        />
      ))}
      <SmallButton icon="plus" label="Add another number" onPress={() => onChange([...shown, untagged('')])} />
    </>
  );
}

/**
 * The Business's own details. `setup` is Set up your business (name, phone and
 * address); `name` is Name and logo; `contact` is Contact and address. On each,
 * the optional fields of that part sit behind More details.
 */
export function BusinessForm({ form, part }: { form: SetupForm; part: 'setup' | 'name' | 'contact' }) {
  const { business: b, edit, errors } = form;
  const address = (change: Partial<BusinessDetails['address']>) => {
    edit({ address: { ...b.address, ...change } });
    form.setErrors((e) => clearFixed(e, change));
  };
  const naming = part !== 'contact';
  const contact = part !== 'name';
  const more = useMoreDetails({
    groups: [
      ...(naming
        ? [
            { name: 'trading name', summary: b.tradingAs ? `Trading as ${b.tradingAs}` : '', fields: [{ key: 'tradingAs', label: 'Trading as' }] },
            { name: 'what you do', summary: b.whatWeDo, fields: [{ key: 'whatWeDo', label: 'What you do' }] },
          ]
        : []),
      ...(contact
        ? [
            { name: 'building', summary: b.address.building, fields: [{ key: 'building', label: 'Building or complex' }] },
            { name: 'email', summary: b.email, fields: [{ key: 'email', label: 'Email' }] },
            { name: 'tax number', summary: b.taxNumber ? `Tax number ${b.taxNumber}` : '', fields: [{ key: 'taxNumber', label: 'Tax number' }] },
          ]
        : []),
    ],
    check: () => problemsWith(b),
  });
  form.moreRef.current = more;
  return (
    <>
      {naming ? (
        <TextField label="Business name" value={b.name} onChange={(name) => edit({ name })} error={errors.name} autoCapitalize="words" />
      ) : null}
      {part === 'name' ? <LogoPicker form={form} /> : null}
      {contact ? (
        <>
          <PhoneFields phones={b.phones} onChange={(phones) => edit({ phones })} errors={errors} />
          <TextField
            label="Street address"
            hint="Stand number and street"
            value={b.address.line1}
            onChange={(line1) => address({ line1 })}
            error={errors.line1}
          />
          <TextField label="Suburb" value={b.address.suburb} onChange={(suburb) => address({ suburb })} error={errors.suburb} />
          <TextField label="Town or city" value={b.address.city} onChange={(city) => address({ city })} error={errors.city} />
        </>
      ) : null}
      <MoreDetailsRow more={more} />
      <MoreDetailsSheet more={more}>
        {naming ? (
          <>
            <TextField label="Trading as" hint="Printed above your business name." value={b.tradingAs} onChange={(tradingAs) => edit({ tradingAs })} />
            <TextField
              label="What you do"
              hint={'For example "Plumbing, tiling and building"'}
              value={b.whatWeDo}
              onChange={(whatWeDo) => edit({ whatWeDo })}
            />
          </>
        ) : null}
        {contact ? (
          <>
            <TextField label="Building or complex" value={b.address.building} onChange={(building) => address({ building })} />
            <TextField
              label="Email"
              value={b.email}
              onChange={(email) => edit({ email })}
              error={more.problems.email}
              autoFocus={more.focus === 'email'}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TextField label="Tax number" value={b.taxNumber} onChange={(taxNumber) => edit({ taxNumber })} autoCapitalize="characters" />
          </>
        ) : null}
      </MoreDetailsSheet>
    </>
  );
}

/** Settings › You: the User's name, phones, position and signature. */
export function YouForm({ form }: { form: SetupForm }) {
  const { user: u, editUser, errors } = form;
  return (
    <>
      <TextField label="Your name" value={u.name} onChange={(name) => editUser({ name })} error={errors.name} autoCapitalize="words" />
      <PhoneFields phones={u.phones} onChange={(phones) => editUser({ phones })} errors={errors} />
      <TextField label="Position" hint="Printed under your signature" value={u.position} onChange={(position) => editUser({ position })} autoCapitalize="words" />
      <SignatureForm form={form} />
    </>
  );
}

/** Settings › Documents: how many days a new Quotation is valid for. */
export function ValidityForm({ form }: { form: SetupForm }) {
  const { validDays, setValidDays, errors, setErrors } = form;
  return (
    <TextField
      label="Quotations are valid for"
      hint="Days from the issue date"
      value={validDays}
      onChange={(t) => {
        setValidDays(t);
        setErrors({});
      }}
      error={errors.quotationValidDays}
      keyboardType="number-pad"
    />
  );
}

export function LogoPicker({ form }: { form: SetupForm }) {
  const c = useColours();
  const { db, business: b, edit, errors, setErrors } = form;
  const uri = b.logoFileId ? fileUri(db, b.logoFileId) : null;
  async function choose() {
    try {
      const id = await pickPicture(db, 'logo');
      if (id) edit({ logoFileId: id });
    } catch (e) {
      setErrors({ logo: e instanceof SetupError ? e.message : 'Mhizha could not read that picture. Try another one.' });
    }
  }
  return (
    <View style={local.field}>
      <Text style={[local.label, { color: c.fg }]}>Logo</Text>
      <View style={local.row}>
        <View style={[local.logo, { borderColor: c.line, backgroundColor: c.surface }]}>
          {uri ? (
            <Image source={{ uri }} style={local.logoImage} resizeMode="contain" accessibilityLabel="Your logo" />
          ) : (
            <Text style={[parts.small, { color: c.label }]}>No logo</Text>
          )}
        </View>
        <View style={local.rowActions}>
          <Button label={uri ? 'Change logo' : 'Choose logo'} onPress={choose} />
          {uri ? <Button label="Remove logo" onPress={() => edit({ logoFileId: null, watermark: false })} /> : null}
        </View>
      </View>
      <FormError text={errors.logo} />
    </View>
  );
}

export function LookForm({ form }: { form: SetupForm }) {
  const c = useColours();
  const { business: b, edit, errors } = form;
  const premade = BRAND_COLOURS.find((x) => x.hex === parseColour(b.brandColour));
  const [own, setOwn] = useState(premade ? '' : b.brandColour);
  const colour = parseColour(b.brandColour);
  const textColour = colour ? textColourFor(colour) : null;
  return (
    <>
      <View style={local.field} accessibilityRole="radiogroup" accessibilityLabel="Brand colour">
        <Text style={[local.label, { color: c.fg }]}>Brand colour</Text>
        <Text style={[parts.small, { color: c.label }]}>Used for lines and headings on your Documents.</Text>
        <View style={local.swatches}>
          {BRAND_COLOURS.map((x) => {
            const on = premade?.hex === x.hex;
            return (
              <Tappable
                key={x.hex}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={x.name}
                onPress={() => {
                  setOwn('');
                  edit({ brandColour: x.hex });
                }}
                style={[local.swatchTarget, on && { borderColor: c.fg }]}
              >
                <View style={[local.swatch, { backgroundColor: x.hex, borderColor: c.input }]} />
              </Tappable>
            );
          })}
        </View>
        <Text style={[parts.small, { color: c.label }]}>{premade ? `Chosen: ${premade.name}` : 'Chosen: your own colour'}</Text>
      </View>
      <TextField
        label="Or your own colour"
        hint="Its code, such as #0F766E."
        value={own}
        onChange={(t) => {
          setOwn(t);
          edit({ brandColour: t.trim() ? t : (premade?.hex ?? BRAND_COLOURS[0]!.hex) });
        }}
        error={errors.brandColour}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      {colour && textColour && textColour !== colour ? (
        <Text style={[parts.small, { color: c.label }]}>
          {`Too pale for small text, so small text uses ${textColour}.`}
        </Text>
      ) : null}
      <Choice<FontName>
        label="Font on your Documents"
        options={FONTS.map((f) => ({ value: f, label: f === 'Inter' ? 'Inter (usual)' : f }))}
        value={b.font}
        onChange={(font) => edit({ font })}
      />
      {b.logoFileId ? (
        <Toggle
          label="Faint logo behind the page"
          hint="Your logo, faint, behind each page."
          value={b.watermark}
          onChange={(watermark) => edit({ watermark })}
        />
      ) : null}
    </>
  );
}

export function PaymentForm({ form }: { form: SetupForm }) {
  const { business: b, edit } = form;
  return (
    <>
      <FieldGroup title="Bank">
        <TextField label="Bank" value={b.bankName} onChange={(bankName) => edit({ bankName })} />
        <TextField label="Account name" value={b.accountName} onChange={(accountName) => edit({ accountName })} />
        <TextField
          label="Account number"
          value={b.accountNumber}
          onChange={(accountNumber) => edit({ accountNumber })}
          keyboardType="number-pad"
        />
        <TextField label="Branch" value={b.branch} onChange={(branch) => edit({ branch })} />
      </FieldGroup>
      <TextField
        label="Mobile money"
        hint={'For example "EcoCash 077 123 4567"'}
        value={b.mobileMoney}
        onChange={(mobileMoney) => edit({ mobileMoney })}
      />
    </>
  );
}

export function SignatureForm({ form }: { form: SetupForm }) {
  const c = useColours();
  const { db, business: b, errors, setErrors } = form;
  // The signature is the User's, kept as soon as it is drawn.
  const [signatureId, setSignatureId] = useState(() => theUser(db)?.signatureFileId ?? null);
  const [drawing, setDrawing] = useState(!signatureId);
  const svg = signatureId ? fileText(db, signatureId) : null;
  const keep = (id: string | null) => {
    try {
      // Until the User's own name and number are asked, the Business's stand in.
      if (theUser(db)) setSignature(db, id);
      else saveUser(db, { name: b.name, phones: b.phones, position: '', signatureFileId: id });
    } catch (e) {
      setErrors({ signature: message(e) });
      return false;
    }
    setSignatureId(id);
    return true;
  };
  if (!drawing && svg) {
    return (
      <View style={local.field}>
        <Text style={[local.label, { color: c.fg }]}>Your signature</Text>
        <View style={[local.signature, { borderColor: c.line, backgroundColor: PAPER }]}>
          <SvgXml xml={svg} width="100%" height="100%" accessibilityLabel="Your signature" />
        </View>
        <View style={local.rowActions}>
          <Button label="Draw again" onPress={() => setDrawing(true)} />
          <Button label="Remove signature" onPress={() => keep(null)} />
        </View>
      </View>
    );
  }
  return (
    <>
      <SignaturePad
        onKeep={async (text) => {
          try {
            const id = await keepSignature(db, text);
            if (keep(id)) setDrawing(false);
          } catch {
            setErrors({ signature: 'Mhizha could not keep the signature. Try again.' });
          }
        }}
      />
      <FormError text={errors.signature} />
    </>
  );
}

// --- Document numbers, Start date, Accounting period ---

export function NumbersForm({ form }: { form: SetupForm }) {
  const c = useColours();
  const { db, numbers, setNumbers, errors } = form;
  return (
    <>
      {documentCounters(db).map((counter) => {
        const name = DOCUMENT_TYPES[counter.type].plural;
        if (counter.locked)
          return (
            <View key={counter.type} accessible style={local.field}>
              <Text style={[local.label, { color: c.fg }]}>{`First ${name.slice(0, -1)} number`}</Text>
              <Text style={[parts.body, { color: c.fg }]}>{formatNumber(counter.prefix, counter.startingNumber)}</Text>
              <Text style={[parts.small, { color: c.label }]}>
                {`Locked: ${name} have been Issued. Next is ${nextNumber(counter)}.`}
              </Text>
            </View>
          );
        const text = numbers[counter.type];
        const n = /^\d+$/.test(text.trim()) ? Number(text) : null;
        return (
          <TextField
            key={counter.type}
            label={`First ${name.slice(0, -1)} number`}
            hint={n ? `Printed as ${formatNumber(counter.prefix, n)}` : undefined}
            value={text}
            onChange={(t) => setNumbers((x) => ({ ...x, [counter.type]: t }))}
            error={errors[counter.type]}
            keyboardType="number-pad"
          />
        );
      })}
    </>
  );
}

export function StartForm({ form }: { form: SetupForm }) {
  const c = useColours();
  const { db, start, setStart, errors } = form;
  if (startDateLocked(db))
    return (
      <View accessible style={local.field}>
        <Text style={[parts.body, { color: c.fg }]}>{longDate(startDate(db))}</Text>
        <Text style={[parts.small, { color: c.label }]}>Fixed once you issue a Document or add an Opening balance.</Text>
      </View>
    );
  const date = dateFromParts(start.day, start.month, start.year);
  return (
    <>
      <View style={local.dateRow}>
        <View style={local.dateDay}>
          <TextField label="Day" value={start.day} onChange={(day) => setStart((s) => ({ ...s, day }))} keyboardType="number-pad" />
        </View>
        <View style={local.dateDay}>
          <TextField label="Month" value={start.month} onChange={(month) => setStart((s) => ({ ...s, month }))} keyboardType="number-pad" />
        </View>
        <View style={local.dateYear}>
          <TextField label="Year" value={start.year} onChange={(year) => setStart((s) => ({ ...s, year }))} keyboardType="number-pad" />
        </View>
      </View>
      <Text style={[parts.body, { color: c.fg }]}>{date ? longDate(date) : ' '}</Text>
      <FormError text={errors.start} />
    </>
  );
}

/** Sales in each of the 12 months before the Start date, for the VAT warning only. */
export function SalesForm({ form }: { form: SetupForm }) {
  return (
    <SalesBeforeStartForm
      texts={form.sales}
      problems={form.errors}
      onChange={(month, text) => form.setSales((x) => ({ ...x, [month]: text }))}
    />
  );
}

export function PeriodForm({ form, afterSetup }: { form: SetupForm; afterSetup?: boolean }) {
  const c = useColours();
  const { db, period, setPeriod, errors } = form;
  const pending = afterSetup ? pendingPeriod(db, today()) : null;
  return (
    <>
      <Choice<PeriodSetting['every']>
        label="Review"
        options={PERIOD_CHOICES.map((p) => ({ value: p.every, label: p.label }))}
        value={period.every}
        onChange={(every) => setPeriod((p) => ({ ...p, every }))}
      />
      <Choice<number>
        label="Your year starts in"
        options={MONTHS.map((m, i) => ({ value: i + 1, label: m }))}
        value={period.yearStarts}
        onChange={(yearStarts) => setPeriod((p) => ({ ...p, yearStarts }))}
      />
      <Text style={[parts.small, { color: c.label }]}>
        {afterSetup ? 'A change starts from the next period.' : 'Most people keep January.'}
      </Text>
      {afterSetup ? (
        <Text style={[parts.small, { color: c.label }]}>
          {pending
            ? `Now: ${periodLabel(periodSetting(db, today()))}. From ${longDate(pending.from)}: ${periodLabel(pending.setting)}.`
            : `Now: ${periodLabel(periodSetting(db, today()))}.`}
        </Text>
      ) : null}
      <FormError text={errors.period} />
    </>
  );
}

const local = StyleSheet.create({
  field: { gap: space.s2 },
  label: { fontSize: type.s, lineHeight: lineHeight(type.s), fontWeight: '600' },
  error: { fontSize: type.s, lineHeight: lineHeight(type.s), fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s3 },
  rowActions: { flex: 1, gap: space.s2 },
  logo: {
    width: size.logo,
    height: size.logo,
    borderWidth: size.hairline,
    borderRadius: radius.r,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: { width: size.logo, height: size.logo },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s1 },
  swatchTarget: {
    width: size.touch + space.s1,
    height: size.touch + space.s1,
    borderRadius: radius.pill,
    borderWidth: size.ring - 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: size.touch - space.s2, height: size.touch - space.s2, borderRadius: radius.pill, borderWidth: size.hairline },
  signature: { height: size.signatureH, borderWidth: size.hairline, borderRadius: radius.r, padding: space.s2 },
  dateRow: { flexDirection: 'row', gap: space.s2 },
  dateDay: { flex: 1 },
  dateYear: { flex: 1.5 },
});
