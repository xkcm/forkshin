import { useTranslation } from 'react-i18next';

import { NumberInput, PasswordInput, Select, Switch, TextInput } from '../../download/host';
import { Field, Value } from '../api';

interface SettingFieldProps {
    field: Field;
    isDisabled: boolean;
    onChange: (value: Value) => void;
    /** Undefined until the user changes it. */
    value?: Value;
}

/** Draws a setting by its type alone; what it means is for the gateway to say. */
export const SettingField = ({ field, isDisabled, onChange, value }: SettingFieldProps) => {
    const { t } = useTranslation();
    const { help, isSet, label, max, min, options, type } = field;
    const current = value ?? field.value;
    const shared = { description: help, disabled: isDisabled, label };

    switch (type) {
        case 'number':
            return (
                <NumberInput
                    {...shared}
                    max={max}
                    min={min}
                    // Empty while a new number is being typed.
                    onChange={(next) => typeof next === 'number' && onChange(next)}
                    value={Number(current)}
                />
            );
        case 'secret':
            return (
                <PasswordInput
                    {...shared}
                    autoComplete="new-password"
                    onChange={(event) => onChange(event.currentTarget.value)}
                    placeholder={isSet ? t('forkshin.discover.settings.isSet') : undefined}
                    value={String(value ?? '')}
                />
            );
        case 'select':
            return (
                <Select
                    {...shared}
                    data={options ?? []}
                    onChange={(next) => next !== null && onChange(next)}
                    value={String(current)}
                />
            );
        case 'toggle':
            return (
                <Switch
                    {...shared}
                    checked={Boolean(current)}
                    onChange={(event) => onChange(event.currentTarget.checked)}
                />
            );
        default:
            return (
                <TextInput
                    {...shared}
                    onChange={(event) => onChange(event.currentTarget.value)}
                    value={String(current)}
                />
            );
    }
};
