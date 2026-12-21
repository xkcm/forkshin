import { Reorder, useDragControls } from 'motion/react';
import { KeyboardEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ActionIcon, Button, Icon, Switch, Text, TextTitle } from '../download/host';
import { Field, Setting, SettingsChange, Value } from './api';
import styles from './gateway-settings.module.css';
import { SettingField } from './setting-field';

interface FieldsProps {
    canEditShared: boolean;
    fields: Field[];
    onChange: (values: Record<string, Value>) => void;
}

/** The fields that people need, and the others behind a button. */
export const Fields = ({ canEditShared, fields, onChange }: FieldsProps) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const basic = fields.filter((field) => !field.advanced);
    const advanced = fields.filter((field) => field.advanced);

    return (
        <>
            {[...basic, ...(isOpen ? advanced : [])].map((field) => (
                <SettingField
                    field={field}
                    isDisabled={!field.perUser && !canEditShared}
                    key={field.key}
                    onChange={(value) => onChange({ [field.key]: value })}
                />
            ))}
            {advanced.length > 0 && !isOpen && (
                <div>
                    <Button
                        onClick={() => setIsOpen(true)}
                        p={0}
                        size="compact-xs"
                        variant="subtle"
                    >
                        {t('forkshin.settings.advanced')}
                    </Button>
                </div>
            )}
        </>
    );
};

interface SettingRowProps {
    canEditShared: boolean;
    canMove: boolean;
    /** One of the rows is being dragged. */
    isSorting: boolean;
    isTesting: boolean;
    onChange: (change: { enabled?: boolean; values?: Record<string, Value> }) => void;
    onDrop: () => void;
    onMove: (by: number) => void;
    onTest?: () => void;
    setting: Setting;
}

const SettingRow = ({
    canEditShared,
    canMove,
    isSorting,
    isTesting,
    onChange,
    onDrop,
    onMove,
    onTest,
    setting,
}: SettingRowProps) => {
    const { t } = useTranslation();
    const controls = useDragControls();
    const [isOpen, setIsOpen] = useState(false);
    const { description, enabled, fields, label = setting.name, name, status } = setting;
    const hasMore = fields.length > 0 || Boolean(onTest);
    const problem = enabled && status && !status.ok ? status.message : null;
    /** What a service knows about itself when all is well, e.g. how long its login lasts. */
    const info = enabled && status?.ok && status.message ? status.message : null;

    const moveByKey = (event: KeyboardEvent) => {
        const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (!by) return;
        event.preventDefault();
        onMove(by);
    };

    return (
        <Reorder.Item
            as="div"
            className={styles.item}
            dragControls={controls}
            dragListener={false}
            // Anything else would stretch the row while its options open.
            layout="position"
            onDragEnd={onDrop}
            transition={{ layout: { duration: isSorting ? 0.2 : 0 } }}
            value={name}
        >
            <div className={styles.row}>
                {canMove && (
                    <ActionIcon
                        aria-label={t('forkshin.settings.move', { name: label })}
                        className={styles.handle}
                        icon="dragVertical"
                        onKeyDown={moveByKey}
                        onPointerDown={(event) => controls.start(event)}
                        size="sm"
                        variant="transparent"
                    />
                )}
                <div className={styles.text} data-off={!enabled}>
                    <Text fw={500}>{label}</Text>
                    {problem ? (
                        <Text className={styles.problem} size="sm">
                            <Icon color="error" icon="error" size="sm" /> {problem}
                        </Text>
                    ) : (
                        (info ?? description) && (
                            <Text isMuted size="sm">
                                {info ?? description}
                            </Text>
                        )
                    )}
                </div>
                {hasMore && (
                    <ActionIcon
                        aria-expanded={isOpen}
                        aria-label={t('forkshin.settings.options', { name: label })}
                        icon={isOpen ? 'arrowUpS' : 'arrowDownS'}
                        onClick={() => setIsOpen(!isOpen)}
                        variant="subtle"
                    />
                )}
                <Switch
                    aria-label={t('forkshin.settings.enable', { name: label })}
                    checked={enabled}
                    disabled={!canEditShared}
                    onChange={(event) => onChange({ enabled: event.currentTarget.checked })}
                />
            </div>
            {isOpen && (
                <div className={styles.options} data-indented={canMove}>
                    <Fields
                        canEditShared={canEditShared}
                        fields={fields}
                        onChange={(values) => onChange({ values })}
                    />
                    {onTest && (
                        <div className={styles.test}>
                            <Button loading={isTesting} onClick={onTest} size="compact-sm">
                                {t('forkshin.settings.test')}
                            </Button>
                            {status?.ok && !isTesting && (
                                <Text isMuted size="sm">
                                    {t('forkshin.settings.testOk')}
                                </Text>
                            )}
                        </div>
                    )}
                </div>
            )}
        </Reorder.Item>
    );
};

interface SettingListProps {
    canEditShared: boolean;
    group: string;
    help?: string;
    onChange: (change: SettingsChange) => void;
    onTest?: (name: string) => void;
    settings: Setting[];
    /** Name of the one that is being tested. */
    testing?: string;
    title: string;
}

/** Things in the user's order: one line each, with their options folded away. */
export const SettingList = ({
    canEditShared,
    group,
    help,
    onChange,
    onTest,
    settings,
    testing,
    title,
}: SettingListProps) => {
    /** While something is dragged. */
    const [dragged, setDragged] = useState<string[]>();
    const saved = settings.map(({ name }) => name);
    const order = dragged ?? saved;

    const saveOrder = (names: string[]) => {
        setDragged(undefined);
        if (names.join() !== saved.join()) onChange({ [group]: names.map((name) => ({ name })) });
    };
    const move = (name: string, by: number) => {
        const from = saved.indexOf(name);
        const to = from + by;
        if (to < 0 || to >= saved.length) return;
        const next = saved.filter((other) => other !== name);
        next.splice(to, 0, name);
        saveOrder(next);
    };

    return (
        <section className={styles.section}>
            <div>
                <TextTitle fw={600} order={4}>
                    {title}
                </TextTitle>
                {help && (
                    <Text isMuted size="sm">
                        {help}
                    </Text>
                )}
            </div>
            <Reorder.Group
                as="div"
                axis="y"
                className={styles.list}
                onReorder={setDragged}
                values={order}
            >
                {order.map((name) => {
                    const setting = settings.find((other) => other.name === name);
                    return (
                        setting && (
                            <SettingRow
                                canEditShared={canEditShared}
                                canMove={canEditShared && settings.length > 1}
                                isSorting={Boolean(dragged)}
                                isTesting={testing === name}
                                key={name}
                                onChange={(change) => onChange({ [group]: [{ name, ...change }] })}
                                onDrop={() => saveOrder(order)}
                                onMove={(by) => move(name, by)}
                                onTest={onTest && (() => onTest(name))}
                                setting={setting}
                            />
                        )
                    );
                })}
            </Reorder.Group>
        </section>
    );
};
