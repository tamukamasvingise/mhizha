import { useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { refusal, wholeNumber } from '../../core';
import type { Db } from '../../db';
import { Choice, FieldGroup, TextField, Toggle } from '../../ui/fields';
import { Button, Tappable, styles as parts } from '../../ui/parts';
import { useColours } from '../../ui/theme';
import { lineHeight, radius, size, space, type } from '../../ui/tokens';
import { BRAND_COLOURS, PAPER, parseColour, textColourFor } from '../colour';
import { longDate, MONTHS, todayAt, type PlainDate } from '../../dates';
import { fileText, fileUri, keepSignature, pickPicture } from '../files';
import { PERIOD_CHOICES, periodLabel, type PeriodSetting } from '../period';
import { SalesBeforeStartForm } from '../../opening/screens/OpeningParts';
import { saveSalesTexts, salesTexts } from '../../opening/openingForm';
import { SignaturePad } from './SignaturePad';
import {
  businessDetails,
  choosePeriod,
  emptyBusiness,
  FONTS,
  pendingPeriod,
  periodSetting,
  problemsWith,
  saveBusinessDetails,
  setStartDate,
  startDate,
  startDateLocked,
  type BusinessDetails,
  type FontName,
} from '../store';
import { numbers as documentNumbers, DOCUMENT_TYPES, formatNumber, type DocumentType } from '../../numbers';
import { setSignature, theUser, userProblems, type UserDetails } from '../user';
import { businessSetUpProblems, saveYourProfile, saveYourBusiness } from '../finishing';
import { MoreDetailsRow, MoreDetailsSheet, useMoreDetails, type MoreDetails } from '../../ui/MoreDetails';
import { people, type Address } from '../../people';
import { untagged } from '../../people/phones';
import { AddressFields } from '../../people/screens/AddressFields';
import { PhoneList } from '../../people/screens/PhoneList';
import { clearFixed, stepProblems, type StepId } from '../wizard';
import { numberTexts, saveStartingNumbers, startFrom, startTexts, validityFrom } from '../setupForm';

// The setup forms. The wizard shows them one step at a time; Settings shows
// the same forms on its own pages. `useSetupForm` holds what the User typed and
// saves a step when they move on.

export const today = (): PlainDate => todayAt(Date.now());

type Errors = Record<string, string>;
const BUSINESS_STEPS: readonly StepId[] = ['name', 'look', 'payment', 'signature'];

/** Runs a save; returns what the User must fix, in one line, or null once saved. */
const notSaved = (save: () => void): string | null => refusal(save)?.message ?? null;

export function useSetupForm(db: Db) {
  const [business, setBusiness] = useState<BusinessDetails>(() => businessDetails(db) ?? emptyBusiness());
  const [numbers, setNumbers] = useState<Record<DocumentType, string>>(() => numberTexts(db));
  const [start, setStart] = useState(() => startTexts(startDate(db)));
  const [period, setPeriod] = useState<PeriodSetting>(() => pendingPeriod(db, today())?.setting ?? periodSetting(db, today()));
  // The 12 months before the Start date; read again when the Start date moves.
  const [sales, setSales] = useState<Record<string, string>>(() => salesTexts(db));
  const [user, setUser] = useState<UserDetails>(
    () => theUser(db) ?? { name: '', phones: [untagged('')], position: '', signatureFileId: null },
  );
  const [validDays, setValidDays] = useState(() => String(business.quotationValidDays));
  const [dueDays, setDueDays] = useState(() => String(business.paymentDueDays));
  // The open form's More details, so Save can open it at a field left wrong.
  const moreRef = useRef<MoreDetails | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  /** `fixed` names the fields typed in, when not every field of `change`. */
  const edit = (change: Partial<BusinessDetails>, fixed: object = change) => {
    setBusiness((b) => ({ ...b, ...change }));
    // An error goes once its field is typed in again; Next checks it afresh.
    setErrors((e) => clearFixed(e, fixed));
  };

  function saveBusiness(problems: Errors): boolean {
    if (Object.keys(problems).length) {
      setErrors(problems);
      return false;
    }
    const problem = notSaved(() => saveBusinessDetails(db, business, today()));
    if (problem) setErrors({ form: problem });
    return !problem;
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
      const problem = notSaved(() => saveYourBusiness(db, business, today()));
      if (problem) setErrors({ form: problem });
      return !problem;
    }
    if (step === 'you') {
      // The signature is kept as soon as it is drawn; Save keeps the rest.
      const current = { ...user, signatureFileId: theUser(db)?.signatureFileId ?? null };
      const problem = notSaved(() => saveYourProfile(db, current, today()));
      if (problem) setErrors(userErrors(current) ?? { form: problem });
      return !problem;
    }
    if (step === 'validity') {
      const read = validityFrom({ validDays, dueDays }, business);
      if (!read.ok) {
        setErrors(read.problems);
        return false;
      }
      const next = read.value;
      setBusiness(next);
      const problem = notSaved(() => saveBusinessDetails(db, next, today()));
      if (problem) setErrors({ form: problem });
      return !problem;
    }
    if (BUSINESS_STEPS.includes(step)) return saveBusiness(stepProblems(step, business));
    if (step === 'numbers') {
      const found = saveStartingNumbers(db, numbers);
      setErrors(found);
      return Object.keys(found).length === 0;
    }
    if (step === 'start') {
      const read = startFrom(start);
      if (!read.ok) {
        setErrors(read.problems);
        return false;
      }
      const date = read.value;
      const problem = notSaved(() => setStartDate(db, date, today()));
      if (problem) {
        setErrors({ start: problem });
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
      const problem = notSaved(() => choosePeriod(db, period, today()));
      if (problem) setErrors({ period: problem });
      return !problem;
    }
    return true;
  }

  const editUser = (change: Partial<UserDetails>) => {
    setUser((u) => ({ ...u, ...change }));
    setErrors((e) => clearFixed(e, change));
  };

  return {
    db, moreRef, business, edit, user, editUser, validDays, setValidDays, dueDays, setDueDays, numbers, setNumbers, start, setStart, period, setPeriod, sales, setSales, errors, setErrors, commit,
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

/**
 * The Business's own details. `setup` is Set up your Business (name, phone and
 * address); `name` is Name and logo; `contact` is Contact and address. On each,
 * the optional fields of that part sit behind More details.
 */
export function BusinessForm({ form, part }: { form: SetupForm; part: 'setup' | 'name' | 'contact' }) {
  const { business: b, edit, errors } = form;
  const [places] = useState(() => people(form.db, today).places());
  const addressProps = {
    value: b.address,
    onChange: (address: Address) => {
      // Only the address fields typed in lose their error.
      const changed = (Object.keys(address) as (keyof Address)[]).filter((k) => address[k] !== b.address[k]);
      edit({ address }, Object.fromEntries(changed.map((k) => [`address.${k}`, true])));
    },
    learned: places,
    errors,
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
          <PhoneList phones={b.phones} onChange={(phones) => edit({ phones })} errors={errors} error={errors.phones} />
          <AddressFields {...addressProps} parts={['lines', 'suburb', 'city']} />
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
            <AddressFields {...addressProps} parts={['building']} />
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
      <PhoneList phones={u.phones} onChange={(phones) => editUser({ phones })} errors={errors} error={errors.phones} />
      <TextField label="Position" hint="Printed under your signature" value={u.position} onChange={(position) => editUser({ position })} autoCapitalize="words" />
      <SignatureForm form={form} />
    </>
  );
}

/** Settings › Documents: how many days a new Quotation is valid for, and how many days after issue a new Invoice is due. */
export function ValidityForm({ form }: { form: SetupForm }) {
  const { validDays, setValidDays, dueDays, setDueDays, errors, setErrors } = form;
  return (
    <>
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
      <TextField
        label="Payment due after"
        hint="Days after issue; 0 means the same day"
        value={dueDays}
        onChange={(t) => {
          setDueDays(t);
          setErrors({});
        }}
        error={errors.paymentDueDays}
        keyboardType="number-pad"
      />
    </>
  );
}

export function LogoPicker({ form }: { form: SetupForm }) {
  const c = useColours();
  const { db, business: b, edit, errors, setErrors } = form;
  const uri = b.logoFileId ? fileUri(db, b.logoFileId) : null;
  async function choose() {
    let id = null as string | null;
    let problem: string | null;
    try {
      // The pick settles first; reading it then throws its refusal, if any, for notSaved to give back.
      const picked = await pickPicture(db, 'logo').then(
        (x) => () => x,
        (e: unknown) => () => {
          throw e;
        },
      );
      problem = notSaved(() => {
        id = picked();
      });
    } catch {
      problem = 'Mhizha could not read that picture. Try another one.';
    }
    if (problem) return setErrors({ logo: problem });
    if (id) edit({ logoFileId: id });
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
  const { db, errors, setErrors } = form;
  // The signature is the User's, kept as soon as it is drawn.
  const [signatureId, setSignatureId] = useState(() => theUser(db)?.signatureFileId ?? null);
  const [drawing, setDrawing] = useState(!signatureId);
  const svg = signatureId ? fileText(db, signatureId) : null;
  const keep = (id: string | null) => {
    const problem = notSaved(() => setSignature(db, id));
    if (problem) {
      setErrors({ signature: problem });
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
          } catch (e) {
            console.warn('MHIZHA_SIGNATURE_ERROR ' + (e instanceof Error ? e.message : String(e)));
            setErrors({ signature: 'Mhizha could not keep the signature. Try again, or send a problem report.' });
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
      {documentNumbers(db).counters().map((counter) => {
        const name = DOCUMENT_TYPES[counter.type].plural;
        if (counter.locked)
          return (
            <View key={counter.type} accessible style={local.field}>
              <Text style={[local.label, { color: c.fg }]}>{`First ${name.slice(0, -1)} number`}</Text>
              <Text style={[parts.body, { color: c.fg }]}>{formatNumber(counter.prefix, counter.startingNumber)}</Text>
              <Text style={[parts.small, { color: c.label }]}>
                {`Locked: ${name} have been Issued. Next is ${formatNumber(counter.prefix, counter.next)}.`}
              </Text>
            </View>
          );
        const text = numbers[counter.type];
        const n = wholeNumber(text);
        return (
          <TextField
            key={counter.type}
            label={`First ${name.slice(0, -1)} number`}
            hint={n ? `Printed as ${formatNumber(counter.prefix, n)}` : 'Fixed once you issue the first one.'}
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
  const read = startFrom(start);
  const date = read.ok ? read.value : null;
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
