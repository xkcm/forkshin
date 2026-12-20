import { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { NumberInput, PasswordInput, Select, Switch, Text, TextInput } from '../download/host';
import { Field, Value } from './api';
import styles from './gateway-settings.module.css';

interface SettingFieldProps {
    field: Field;
    isDisabled: boolean;
    onChange: (value: Value) => void;
}

// Escape closes the settings, and a field that is gone cannot save itself.
const leaveByKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
};

/** Draws a setting by its type alone; what it means is for the gateway to say. */
const Control = ({ field, isDisabled, onChange }: SettingFieldProps) => {
    const { t } = useTranslation();
    const { isSet, label, max, min, options, type, value } = field;
    const shared = { 'aria-label': label, disabled: isDisabled };
    // Saved when the field is left, not at every letter.
    const typed = {
        ...shared,
        key: String(value),
        onKeyDown: leaveByKey,
    };

    switch (type) {
        case 'number':
            return (
                <NumberInput
                    {...typed}
                    defaultValue={Number(value)}
                    max={max}
                    min={min}
                    onBlur={(event) => {
                        const next = Number(event.currentTarget.value);
                        if (event.currentTarget.value && next !== value) onChange(next);
                    }}
                />
            );
        case 'secret':
            return (
                <PasswordInput
                    {...shared}
                    autoComplete="new-password"
                    onBlur={(event) => {
                        const input = event.currentTarget;
                        if (!input.value) return;
                        onChange(input.value);
                        input.value = '';
                    }}
                    onKeyDown={leaveByKey}
                    placeholder={isSet ? t('forkshin.settings.isSet') : undefined}
                />
            );
        case 'select':
            return (
                <Select
                    {...shared}
                    data={options ?? []}
                    onChange={(next) => next !== null && next !== value && onChange(next)}
                    value={String(value)}
                />
            );
        case 'toggle':
            return (
                <Switch
                    {...shared}
                    checked={Boolean(value)}
                    onChange={(event) => onChange(event.currentTarget.checked)}
                />
            );
        default:
            return (
                <TextInput
                    {...typed}
                    defaultValue={String(value)}
                    onBlur={(event) => {
                        const next = event.currentTarget.value.trim();
                        if (next !== value) onChange(next);
                    }}
                />
            );
    }
};

export const SettingField = (props: SettingFieldProps) => {
    const { help, label, type } = props.field;
    return (
        <div className={styles.field}>
            <div className={styles.text}>
                <Text size="sm">{label}</Text>
                {help && (
                    <Text isMuted size="xs">
                        {help}
                    </Text>
                )}
            </div>
            <div className={type === 'toggle' ? undefined : styles.control}>
                <Control {...props} />
            </div>
        </div>
    );
};
