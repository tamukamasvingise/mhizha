import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useToast } from '../../ui/forms';
import { TextField } from '../../ui/fields';
import { AddressFields } from '../../ui/AddressFields';
import { MoreDetailsRow, MoreDetailsSheet, useMoreDetails } from '../../ui/MoreDetails';
import { Button, SubTopBar, styles as parts } from '../../ui/parts';
import { useColours } from '../../ui/theme';
import { InputError, isPhone, type SiteDetails } from '..';
import { siteMoreDetails } from '../siteMore';
import { styles, usePlaces, useProblems, usePeople, type Nav } from './common';

// Adding or changing a Site: its name, Suburb and Town or city; the street,
// building and a contact person behind More details. A new Site starts with
// its Customer's address.

export function SiteForm({ customerId, id, nav }: { customerId: string; id?: string; nav: Nav }) {
  const c = useColours();
  const p = usePeople();
  const places = usePlaces();
  const toast = useToast();
  const { problems, attempt } = useProblems();
  const existing = id ? p.site(id) : null;
  const [d, setD] = useState<SiteDetails>(() =>
    existing
      ? { name: existing.name, address: existing.address, contactName: existing.contactName, contactPhone: existing.contactPhone }
      : { name: '', address: p.customer(customerId).address, contactName: '', contactPhone: '' },
  );
  const [archived, setArchived] = useState(existing?.archived ?? false);
  const set = <K extends keyof SiteDetails>(k: K) => (v: SiteDetails[K]) => setD((old) => ({ ...old, [k]: v }));

  const more = useMoreDetails({
    groups: siteMoreDetails(d),
    check: (): Record<string, string> => (isPhone(d.contactPhone) ? {} : { contactPhone: 'Enter a phone number using digits, for example 077 123 4567.' }),
  });
  const sheetError = (k: string) => more.problems[k] ?? problems[k];

  const save = () =>
    attempt(() => {
      if (id) p.updateSite(id, d);
      else p.addSite(customerId, d);
      nav.back();
    });

  const archive = () => {
    try {
      p.archiveSite(id!);
      setArchived(true);
      toast.show('Site archived. New Jobs cannot be put here. Its Jobs are kept.', {
        label: 'Undo',
        onPress: () => {
          p.unarchiveSite(id!);
          setArchived(false);
        },
      });
    } catch (e) {
      if (!(e instanceof InputError)) throw e;
      toast.show(e.message);
    }
  };

  return (
    <View style={styles.screen}>
      <SubTopBar title={id ? 'Change Site' : 'New Site'} onBack={nav.back} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.main}>
        {archived ? <Text style={[parts.body, { color: c.label }]}>This Site is archived.</Text> : null}
        <TextField label="Site name" hint='For example "House" or "Staff cottages"' value={d.name} onChange={set('name')} error={problems.name} />
        <AddressFields value={d.address} onChange={set('address')} learned={places} parts={['suburb', 'city']} errors={problems} />
        <MoreDetailsRow more={more} />
        <Button
          primary
          label={id ? 'Save changes' : 'Add Site'}
          onPress={() => {
            if (more.ready()) save();
          }}
        />
        {id ? (
          archived ? (
            <Button
              label="Bring back from the archive"
              onPress={() => {
                p.unarchiveSite(id);
                setArchived(false);
                toast.show('The Site is back.');
              }}
            />
          ) : (
            <Button label="Archive Site" onPress={archive} />
          )
        ) : null}
      </ScrollView>
      <MoreDetailsSheet more={more}>
        <AddressFields
          value={d.address}
          onChange={set('address')}
          learned={places}
          parts={['lines', 'building']}
          errors={more.problems}
          focus={more.focus}
        />
        <TextField label="Contact person at the Site" value={d.contactName} onChange={set('contactName')} />
        <TextField
          label="Their phone"
          keyboardType="phone-pad"
          value={d.contactPhone}
          onChange={set('contactPhone')}
          error={sheetError('contactPhone')}
          autoFocus={more.focus === 'contactPhone'}
        />
      </MoreDetailsSheet>
      {toast.view}
    </View>
  );
}
