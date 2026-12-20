import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Notice } from '../../download/components/notice';
import { describeError } from '../../download/describe-error';
import { Gateway } from '../../download/gateway';
import {
    ActionIcon,
    Button,
    Group as Row,
    Stack,
    Switch,
    Text,
    TextTitle,
    toast,
} from '../../download/host';
import {
    Group,
    Setting,
    SettingsChange,
    TestResult,
    useDiscoverSettings,
    useSettingsActions,
    Value,
} from '../api';
import styles from './discover.module.css';
import { DiscoverFrame, Page } from './page';
import { SettingField } from './setting-field';

/** Only what the user changed, by "<group>/<name>". */
type Draft = {
    enabled: Record<string, boolean>;
    order: Partial<Record<Group, string[]>>;
    values: Record<string, Record<string, Value>>;
};
const UNCHANGED: Draft = { enabled: {}, order: {}, values: {} };
const GROUPS: Group[] = ['sources', 'sections', 'general'];

const SettingsPage = ({ gateway }: { gateway: Gateway }) => {
    const { t } = useTranslation();
    const { data, error, isLoading } = useDiscoverSettings(gateway);
    const { save, test } = useSettingsActions(gateway);
    const [draft, setDraft] = useState(UNCHANGED);
    const [results, setResults] = useState<Record<string, TestResult>>({});

    const onError = (failure: Error) =>
        toast.error({ message: describeError(failure, gateway, t) });
    const inOrder = (group: Group): Setting[] => {
        const order = draft.order[group];
        const list = data?.[group] ?? [];
        return order
            ? [...list].sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
            : list;
    };
    const saveDraft = async () => {
        if (draft === UNCHANGED) return;
        const change: SettingsChange = Object.fromEntries(
            GROUPS.map((group) => [
                group,
                inOrder(group).map(({ enabled, name }) => ({
                    enabled: draft.enabled[`${group}/${name}`] ?? enabled,
                    name,
                    values: draft.values[`${group}/${name}`] ?? {},
                })),
            ]),
        );
        await save.mutateAsync(change);
        setDraft(UNCHANGED);
    };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        saveDraft()
            .then(() => toast.success({ message: t('forkshin.discover.settings.saved') }))
            .catch(onError);
    };
    // What is tested is what the gateway has, so the changes go there first.
    const runTest = async (name: string) => {
        try {
            await saveDraft();
            const result = await test.mutateAsync(name);
            setResults((previous) => ({ ...previous, [name]: result }));
        } catch (failure) {
            onError(failure as Error);
        }
    };
    const move = (group: Group, index: number, by: number) => {
        const order = inOrder(group).map(({ name }) => name);
        const [moved] = order.splice(index, 1);
        order.splice(index + by, 0, moved);
        setDraft((previous) => ({ ...previous, order: { ...previous.order, [group]: order } }));
    };

    const canEditShared = data?.canEditShared ?? false;
    const renderSetting = (group: Group, setting: Setting, index: number, count: number) => {
        const { description, fields, label, name } = setting;
        const id = `${group}/${name}`;
        const isOn = draft.enabled[id] ?? setting.enabled;
        const result = results[name] ?? setting.status;

        return (
            <div className={styles.setting} key={name}>
                {label && (
                    <div className={styles.settingHeader}>
                        <Switch
                            aria-label={t('forkshin.discover.settings.enable', { name: label })}
                            checked={isOn}
                            disabled={!canEditShared}
                            onChange={(event) => {
                                const { checked } = event.currentTarget;
                                setDraft((previous) => ({
                                    ...previous,
                                    enabled: { ...previous.enabled, [id]: checked },
                                }));
                            }}
                        />
                        <div className={styles.trackMeta}>
                            <Text fw={600}>{label}</Text>
                            <Text isMuted size="sm">
                                {description}
                            </Text>
                        </div>
                        {([-1, 1] as const).map((by) => {
                            const text = t(`forkshin.discover.settings.${by < 0 ? 'up' : 'down'}`, {
                                name: label,
                            });
                            return (
                                <ActionIcon
                                    aria-label={text}
                                    disabled={
                                        !canEditShared || index + by < 0 || index + by >= count
                                    }
                                    icon={by < 0 ? 'arrowUp' : 'arrowDown'}
                                    key={by}
                                    onClick={() => move(group, index, by)}
                                    variant="subtle"
                                />
                            );
                        })}
                    </div>
                )}
                {fields.length > 0 && (
                    <div className={styles.fields}>
                        {fields.map((field) => (
                            <SettingField
                                field={field}
                                isDisabled={!field.perUser && !canEditShared}
                                key={field.key}
                                onChange={(value) =>
                                    setDraft((previous) => ({
                                        ...previous,
                                        values: {
                                            ...previous.values,
                                            [id]: { ...previous.values[id], [field.key]: value },
                                        },
                                    }))
                                }
                                value={draft.values[id]?.[field.key]}
                            />
                        ))}
                    </div>
                )}
                {group === 'sources' && (
                    <Row gap="sm">
                        <Button
                            loading={test.isPending && test.variables === name}
                            onClick={() => runTest(name)}
                            size="compact-sm"
                        >
                            {t('forkshin.discover.settings.test')}
                        </Button>
                        {result &&
                            (result.ok ? (
                                <Text isMuted size="sm">
                                    {t('forkshin.discover.settings.testOk')}
                                </Text>
                            ) : (
                                <Notice isError>{result.message}</Notice>
                            ))}
                    </Row>
                )}
            </div>
        );
    };
    const renderGroup = (group: Group) => {
        const settings = inOrder(group);
        return settings.map((setting, index) =>
            renderSetting(group, setting, index, settings.length),
        );
    };

    return (
        <Page
            error={error}
            gateway={gateway}
            hasBack
            isLoading={isLoading}
            title={t('forkshin.discover.settings.title')}
        >
            {data && (
                <form className={styles.form} onSubmit={submit}>
                    <Stack gap="md">
                        {!canEditShared && (
                            <Notice>{t('forkshin.discover.settings.adminOnly')}</Notice>
                        )}
                        <TextTitle fw={700} order={3}>
                            {t('forkshin.discover.settings.sources')}
                        </TextTitle>
                        <Text isMuted size="sm">
                            {t('forkshin.discover.settings.sourceOrder')}
                        </Text>
                        {renderGroup('sources')}
                        <TextTitle fw={700} order={3}>
                            {t('forkshin.discover.settings.sections')}
                        </TextTitle>
                        {renderGroup('sections')}
                        {renderGroup('general')}
                        <div className={styles.settingsFooter}>
                            <Button
                                disabled={draft === UNCHANGED}
                                loading={save.isPending}
                                type="submit"
                                variant="filled"
                            >
                                {t('forkshin.action.save')}
                            </Button>
                        </div>
                    </Stack>
                </form>
            )}
        </Page>
    );
};

const SettingsRoute = () => (
    <DiscoverFrame>{(gateway) => <SettingsPage gateway={gateway} />}</DiscoverFrame>
);

export default SettingsRoute;
