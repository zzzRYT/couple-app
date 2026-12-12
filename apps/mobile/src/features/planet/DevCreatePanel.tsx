import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, TextField } from '../../ui/components';
import { fakeGenerator, type GenerationInput, type GenerationJob } from './generator';
import { pickRegion } from './photo';

const generator = fakeGenerator();
type Props = { onClose: () => void; onPlace: () => Promise<boolean>; canPlace: boolean };
/** Keeps the existing development-only prototype separate from shared inventory mutations. */
export function DevCreatePanel({ onClose, onPlace, canPlace }: Props) {
  const { t } = useTranslation(); const [prompt, setPrompt] = useState(''); const [photo, setPhoto] = useState<string | null>(null);
  const [job, setJob] = useState<GenerationJob | null>(null); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!job || (job.state !== 'queued' && job.state !== 'running')) return;
    const timer = setTimeout(() => setJob((current) => current ? generator.poll(current) : current), 1000);
    return () => clearTimeout(timer);
  }, [job]);
  const submit = (input: GenerationInput) => { setMessage(''); setJob(generator.submit(input)); };
  const choosePhoto = async (source: 'camera' | 'library') => {
    try {
      const picked = await pickRegion(source);
      if (picked === 'denied') setMessage('planet.photoDenied');
      else if (picked !== 'cancelled') { setPhoto(picked.uri); setMessage(''); }
    } catch { setMessage('planet.photoError'); }
  };
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ position: 'absolute', bottom: 0, left: 12, right: 12 }}>
    <View style={{ backgroundColor: '#FFFAF2', borderRadius: 20, padding: 16, gap: 8 }}>
      <Text>{t('planet.sampleNotice')}</Text>
      {!job && <><TextField label={t('planet.createPrompt')} value={prompt} onChangeText={setPrompt} maxLength={300} multiline />
        <Button label={t('planet.createSend')} disabled={!prompt.trim()} onPress={() => submit({ kind: 'text', prompt })} />
        <View style={{ flexDirection: 'row', gap: 8 }}><Button compact variant="secondary" label={t('planet.photoTake')} onPress={() => void choosePhoto('camera')} /><Button compact variant="secondary" label={t('planet.photoPick')} onPress={() => void choosePhoto('library')} /></View>
        {!!photo && <><Image accessibilityLabel={t('planet.photoRegion')} source={{ uri: photo }} style={{ width: 96, height: 96, borderRadius: 12, alignSelf: 'center' }} /><Button label={t('planet.photoSend')} onPress={() => submit({ kind: 'photo', croppedRegionUri: photo })} /></>}</>}
      {job && (job.state === 'queued' || job.state === 'running') && <><Text accessibilityLiveRegion="polite">{t(job.state === 'queued' ? 'planet.queued' : 'planet.running')}</Text><Button variant="secondary" label={t('common.cancel')} onPress={() => setJob(generator.cancel(job))} /></>}
      {job?.state === 'succeeded' && <><Text>{t(canPlace ? 'planet.preview' : 'planet.capacity')}</Text><Button label={t('planet.place')} disabled={busy || !canPlace} onPress={() => { setBusy(true); void onPlace().then((ok) => { if (ok) onClose(); }).finally(() => setBusy(false)); }} /><Button variant="secondary" label={t('planet.regenerate')} onPress={() => setJob(null)} /></>}
      {job && ['failed', 'rejected', 'cancelled'].includes(job.state) && <><Text accessibilityLiveRegion="polite">{t(job.state === 'failed' ? 'planet.failed' : job.state === 'rejected' ? 'planet.rejected' : 'planet.cancelled')}</Text><Button label={t('common.retry')} onPress={() => setJob(null)} /></>}
      {!!message && <Text accessibilityLiveRegion="polite">{t(message)}</Text>}
      <Button variant="ghost" label={t('common.close')} onPress={onClose} />
    </View>
  </KeyboardAvoidingView>;
}
