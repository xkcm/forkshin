import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Gateway } from '../../download/gateway';
import { ActionIcon, Button, TextTitle } from '../../download/host';
import { Section } from '../api';
import { DISCOVER_ROUTE } from '../constants';
import styles from './discover.module.css';
import { ItemCard } from './item-card';

interface ItemRowProps {
    gateway: Gateway;
    /** The section has a page of its own. */
    hasPage?: boolean;
    section: Section;
}

/** A title and a row of covers that scrolls sideways. */
export const ItemRow = ({ gateway, hasPage, section: { id, items, title } }: ItemRowProps) => {
    const { t } = useTranslation();
    const ref = useRef<HTMLDivElement>(null);
    const scroll = (direction: number) =>
        ref.current?.scrollBy({
            behavior: 'smooth',
            left: direction * ref.current.clientWidth * 0.9,
        });

    return (
        <section className={styles.section}>
            <div className={styles.sectionHeader}>
                <TextTitle fw={700} order={3}>
                    {title}
                </TextTitle>
                <div className={styles.arrows}>
                    {hasPage && (
                        <Button
                            component={Link}
                            size="compact-sm"
                            to={`${DISCOVER_ROUTE}/section/${encodeURIComponent(id)}`}
                            variant="subtle"
                        >
                            {t('forkshin.discover.showAll')}
                        </Button>
                    )}
                    <ActionIcon
                        aria-label={t('forkshin.discover.previous')}
                        data-arrow
                        icon="arrowLeftS"
                        onClick={() => scroll(-1)}
                        variant="subtle"
                    />
                    <ActionIcon
                        aria-label={t('forkshin.discover.next')}
                        data-arrow
                        icon="arrowRightS"
                        onClick={() => scroll(1)}
                        variant="subtle"
                    />
                </div>
            </div>
            <div className={styles.row} ref={ref}>
                {items.map((item) => (
                    <ItemCard gateway={gateway} item={item} key={item.ref} list={items} />
                ))}
            </div>
        </section>
    );
};
