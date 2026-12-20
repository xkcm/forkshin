import { ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Notice } from '../../download/components/notice';
import { describeError } from '../../download/describe-error';
import { Gateway } from '../../download/gateway';
import {
    AppRoute,
    LibraryBackgroundOverlay,
    LibraryContainer,
    LibraryHeader,
    LibraryHeaderBar,
    LibraryItem,
    NativeScrollArea,
    Spinner,
    Stack,
    Text,
    useFastAverageColor,
} from '../../download/host';
import styles from './discover.module.css';

// The color of Feishin's own pages while the cover has none.
const FALLBACK = 'var(--theme-colors-foreground-muted)';

interface DetailPageProps {
    children: ReactNode;
    coverUrl?: string;
    error: Error | null;
    gateway: Gateway;
    /** Under the title. */
    header?: ReactNode;
    isLoading: boolean;
    kind: 'album' | 'artist';
    title?: string;
    /** Over the title. */
    type: string;
}

/** An artist or album that is not in the library, on a page like those of the library. */
export const DetailPage = ({
    children,
    coverUrl,
    error,
    gateway,
    header,
    isLoading,
    kind,
    title,
    type,
}: DetailPageProps) => {
    const { t } = useTranslation();
    const headerRef = useRef<HTMLDivElement>(null);
    const { background = FALLBACK } = useFastAverageColor({
        id: coverUrl,
        src: coverUrl,
        srcLoaded: true,
    });

    if (isLoading) return <Spinner container />;
    return (
        <NativeScrollArea
            pageHeaderProps={{
                backgroundColor: background,
                children: (
                    <LibraryHeaderBar>
                        <LibraryHeaderBar.Title>{title}</LibraryHeaderBar.Title>
                    </LibraryHeaderBar>
                ),
                offset: 200,
                target: headerRef,
            }}
        >
            {title && (
                <LibraryBackgroundOverlay backgroundColor={background} headerRef={headerRef} />
            )}
            <LibraryContainer>
                {title && (
                    <LibraryHeader
                        imageUrl={coverUrl}
                        item={{
                            children: (
                                <Text fw={600} size="md" tt="uppercase">
                                    {type}
                                </Text>
                            ),
                            route: AppRoute.HOME,
                            type: kind === 'album' ? LibraryItem.ALBUM : LibraryItem.ALBUM_ARTIST,
                        }}
                        ref={headerRef}
                        title={title}
                    >
                        <Stack className={styles.headerDetails} gap="md" w="100%">
                            {header}
                        </Stack>
                    </LibraryHeader>
                )}
                <div className={styles.details}>
                    {error && (
                        <div role="alert">
                            <Notice isError>{describeError(error, gateway, t)}</Notice>
                        </div>
                    )}
                    {children}
                </div>
            </LibraryContainer>
        </NativeScrollArea>
    );
};
