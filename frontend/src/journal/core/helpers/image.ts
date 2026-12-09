// Şəkli kiçildib JPEG data URL-ə çevirir: TradingView screenshot-ları bir neçə MB
// ola bilir, saxlamaq və export etmək üçün ~200 KB kifayətdir.
export const compressImage = (file: Blob, maxSize = 1600, quality = 0.85): Promise<string> =>
    new Promise((resolve, reject) => {
        if (!file.type.startsWith('image/')) {
            reject(new Error('not_image'));
            return;
        }
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(image.width * scale);
            canvas.height = Math.round(image.height * scale);
            const context = canvas.getContext('2d');
            if (!context) {
                URL.revokeObjectURL(url);
                reject(new Error('no_canvas'));
                return;
            }
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('load_failed'));
        };
        image.src = url;
    });
