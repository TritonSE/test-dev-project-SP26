import Image from "next/image";

import styles from "../history.module.css";

import HistoryPhotoTags from "./HistoryPhotoTags";

import type { PhotoTag } from "./HistoryPhotoTags";

const CLOSE_ICON_SIZE = 32;

type HistorySocialPopupProps = {
  eventName: string;
  photoUrls: string[];
  tags: PhotoTag[];
  onClose: () => void;
};

export default function HistorySocialPopup({
  eventName,
  photoUrls,
  tags,
  onClose,
}: HistorySocialPopupProps) {
  return (
    <div className={styles.popupOverlay} onClick={onClose}>
      <div className={styles.popup} onClick={(e) => e.stopPropagation()}>
        <div className={styles.popupHeader}>
          <h2 className={styles.popupTitle}>{eventName}</h2>

          <button type="button" className={styles.popupClose} onClick={onClose} aria-label="Close">
            <Image
              src="/red-close-icon.svg"
              alt=""
              width={CLOSE_ICON_SIZE}
              height={CLOSE_ICON_SIZE}
            />
          </button>
        </div>

        <div className={styles.popupPhotos}>
          {photoUrls.map((url, index) => (
            <div key={url} className={styles.photoFrame}>
              {/* eslint-disable-next-line next/no-img-element */}
              <img src={url} alt={eventName} className={styles.popupPhoto} />
              <HistoryPhotoTags tags={tags.filter((tag) => tag.photoIndex === index)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
