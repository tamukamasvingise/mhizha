import { Contact, ContactField, requestPermissionsAsync } from 'expo-contacts';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SmallButton, useToast } from '../../ui/forms';
import { FieldGroup, TextField, Toggle } from '../../ui/fields';
import { MoreDetailsRow, MoreDetailsSheet, useMoreDetails } from '../../ui/MoreDetails';
import { Button, SubTopBar, styles as parts } from '../../ui/parts';
import { useColours } from '../../ui/theme';
import { noAddress, untagged, type CustomerDetails } from '..';
import { customerMoreDetails, customerProblems } from '../customerMore';
import { fromContact } from '../fromContact';
import { AddressFields, styles, useProblems, usePeople, type Nav } from './common';

// Adding a Customer (with their first Site and an optional note), or changing
// one. Name and phone are open; the rest sits behind More details. A new
// Customer can be filled in from the phone's contacts.

const blank: CustomerDetails = { kind: 'person', name: '', phones: [untagged('')], whatsapp: '', email: '', address: noAddress, taxNumber: '' };

export function CustomerForm({ id, nav }: { id?: string; nav: Nav }) {
  const c = useColours();
  const p = usePeople();
  const toast = useToast();
  const { problems, attempt } = useProblems();
  const [d, setD] = useState<CustomerDetails>(() => {
    if (!id) return blank;
    const x = p.customer(id);
    return { ...x, phones: x.phones.length > 0 ? x.phones : [untagged('')] };
  });
  const [firstSiteName, setFirstSiteName] = useState('');
  const [note, setNote] = useState('');
  const set = <K extends keyof CustomerDetails>(k: K) => (v: CustomerDetails[K]) => setD((old) => ({ ...old, [k]: v }));
  const setPhone = (i: number) => (v: string) => setD((old) => ({ ...old, phones: old.phones.map((x, j) => (j === i ? { ...x, number: v } : x)) }));

  const fillFromContacts = async () => {
    try {
      const allowed = await requestPermissionsAsync();
      if (!allowed.granted) {
        toast.show('Mhizha may not read your contacts. Type the details instead, or allow it in the phone settings.');
        return;
      }
      const picked = await Contact.presentPicker();
      if (!picked) return;
      const details = await picked.getDetails([
        ContactField.FULL_NAME,
        ContactField.GIVEN_NAME,
        ContactField.FAMILY_NAME,
        ContactField.COMPANY,
        ContactField.PHONES,
        ContactField.EMAILS,
        ContactField.ADDRESSES,
      ]);
      const fill = fromContact(details);
      setD((old) => ({ ...old, ...fill, phones: fill.phones.length > 0 ? fill.phones : [untagged('')] }));
      toast.show('Filled in from your contacts. Check the details, then save.');
    } catch {
      toast.show('The contact could not be read. Type the details instead.');
    }
  };

  const save = () => {
    attempt(() => {
      if (id) {
        p.updateCustomer(id, d);
        nav.back();
      } else {
        const made = p.addCustomer({ ...d, firstSiteName, note });
        nav.replace({ screen: 'customer', id: made });
      }
    });
  };

  const more = useMoreDetails({
    groups: customerMoreDetails(d, { firstSiteName, note }, !id),
    check: () => customerProblems(d),
  });
  const sheetError = (k: string) => more.problems[k] ?? problems[k];

  const errorCount = Object.keys(problems).length;
  return (
    <View style={styles.screen}>
      <SubTopBar title={id ? 'Change Customer' : 'New Customer'} onBack={nav.back} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.main}>
        {id ? null : (
          <SmallButton icon="people" label="Fill in from phone contacts" onPress={() => void fillFromContacts()} />
        )}
        <TextField
          label={d.kind === 'person' ? 'Name' : 'Name of the organisation'}
          value={d.name}
          onChange={set('name')}
          error={problems.name}
        />
        <View style={styles.group}>
          {d.phones.map((ph, i) => (
            <TextField
              key={i}
              label={i === 0 ? 'Phone' : `Phone ${i + 1}`}
              hint={i === 0 ? 'For example 077 123 4567' : undefined}
              keyboardType="phone-pad"
              value={ph.number}
              onChange={setPhone(i)}
              error={problems[`phones.${i}`]}
            />
          ))}
          <View style={styles.buttons}>
            <SmallButton icon="plus" label="Add another phone" onPress={() => set('phones')([...d.phones, untagged('')])} />
          </View>
        </View>
        {errorCount > 0 ? (
          <Text accessibilityLiveRegion="polite" style={[parts.small, { color: c.bad }]}>
            {errorCount === 1 ? '! Fix the field marked above, then save.' : '! Fix the fields marked above, then save.'}
          </Text>
        ) : null}
        <MoreDetailsRow more={more} />
        <Button
          primary
          label={id ? 'Save changes' : 'Save Customer'}
          onPress={() => {
            if (more.ready()) save();
          }}
        />
      </ScrollView>
      <MoreDetailsSheet more={more}>
        <Toggle
          label="This is a company or organisation"
          value={d.kind === 'organisation'}
          onChange={(on) => set('kind')(on ? 'organisation' : 'person')}
        />
        <TextField
          label="WhatsApp number"
          hint="Leave empty to use the first phone"
          keyboardType="phone-pad"
          value={d.whatsapp}
          onChange={set('whatsapp')}
          error={sheetError('whatsapp')}
          autoFocus={more.focus === 'whatsapp'}
        />
        <TextField
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          value={d.email}
          onChange={set('email')}
          error={sheetError('email')}
          autoFocus={more.focus === 'email'}
        />
        <FieldGroup title="Address">
          <AddressFields value={d.address} onChange={set('address')} />
        </FieldGroup>
        <TextField label="Tax number" hint="BP or VAT number, if they have one" value={d.taxNumber} onChange={set('taxNumber')} />
        {id ? null : (
          <>
            <TextField
              label="First Site"
              hint='For example "House". Uses the address above.'
              value={firstSiteName}
              onChange={setFirstSiteName}
            />
            <TextField label="Note" hint="For example: prefers WhatsApp" value={note} onChange={setNote} />
          </>
        )}
      </MoreDetailsSheet>
      {toast.view}
    </View>
  );
}
