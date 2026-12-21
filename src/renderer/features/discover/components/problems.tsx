import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Notice } from '../../download/components/notice';
import { Button, Group, Text } from '../../download/host';

/** Sources that did not answer: one quiet line, with the details one click away. */
export const Problems = ({
    problems,
}: {
    problems: { label: string; message: string; source: string }[];
}) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    if (!problems.length) return null;
    if (problems.length === 1 || isOpen) {
        return (
            <>
                {problems.map(({ label, message, source }) => (
                    <Notice key={source}>
                        {t('forkshin.discover.problem', { message, source: label })}
                    </Notice>
                ))}
                {problems.length > 1 && (
                    <Button onClick={() => setIsOpen(false)} size="compact-sm" variant="subtle">
                        {t('forkshin.discover.hideProblems')}
                    </Button>
                )}
            </>
        );
    }
    return (
        <Group gap="xs">
            <Text isMuted size="sm">
                {t('forkshin.discover.problems', { count: problems.length })}
            </Text>
            <Button onClick={() => setIsOpen(true)} size="compact-sm" variant="subtle">
                {t('forkshin.discover.showProblems')}
            </Button>
        </Group>
    );
};
