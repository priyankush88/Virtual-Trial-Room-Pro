import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AppStep } from './types';
import CameraView from './components/CameraView';
import Spinner from './components/Spinner';
import { performVirtualTryOn } from './services/geminiService';

const Header = () => (
    <header className="absolute top-0 left-0 w-full p-4 text-center bg-gradient-to-b from-black/70 to-transparent z-10">
        <h1 className="text-2xl font-bold">Virtual Trial Room <span className="font-light text-gray-300">by Drivi.AI</span></h1>
    </header>
);

const App: React.FC = () => {
    const [step, setStep] = useState<AppStep>(AppStep.SELECT_CUSTOMER_SOURCE);
    const [customerImage, setCustomerImage] = useState<string | null>(null);
    const [garmentImage, setGarmentImage] = useState<string | null>(null);
    const [resultImages, setResultImages] = useState<string[]>([]);
    const [activeResultIndex, setActiveResultIndex] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const customerFileInputRef = useRef<HTMLInputElement>(null);
    const garmentFileInputRef = useRef<HTMLInputElement>(null);
    const [installPrompt, setInstallPrompt] = useState<any>(null);

    useEffect(() => {
        const handler = (e: Event) => {
            e.preventDefault();
            setInstallPrompt(e);
        };
        window.addEventListener('beforeinstallprompt', handler);
        return () => {
            window.removeEventListener('beforeinstallprompt', handler);
        };
    }, []);

    const handleInstallClick = async () => {
        if (!installPrompt) {
            return;
        }
        installPrompt.prompt();
        const { outcome } = await installPrompt.userChoice;
        if (outcome === 'accepted') {
            console.log('User accepted the install prompt');
        } else {
            console.log('User dismissed the install prompt');
        }
        setInstallPrompt(null);
    };


    const handleCustomerCapture = (imageDataUrl: string) => {
        setCustomerImage(imageDataUrl);
        setStep(AppStep.PREVIEW_CUSTOMER);
    };
    
    const handleCustomerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                if (typeof reader.result === 'string') {
                    handleCustomerCapture(reader.result);
                }
            };
            reader.onerror = () => {
                setError("Failed to read the selected file. Please try another image.");
                setStep(AppStep.SELECT_CUSTOMER_SOURCE); // Go back to selection
            }
            reader.readAsDataURL(file);
        }
    };

    const handleCustomerUploadClick = () => {
        customerFileInputRef.current?.click();
    };

    const handleGarmentCapture = (imageDataUrl: string) => {
        setGarmentImage(imageDataUrl);
        setStep(AppStep.PREVIEW_GARMENT);
    };

    const handleGarmentUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                if (typeof reader.result === 'string') {
                    handleGarmentCapture(reader.result);
                }
            };
            reader.onerror = () => {
                setError("Failed to read the selected file. Please try another image.");
                setStep(AppStep.SELECT_GARMENT_SOURCE); // Go back to selection
            }
            reader.readAsDataURL(file);
        }
    };

    const handleGarmentUploadClick = () => {
        garmentFileInputRef.current?.click();
    };


    const handleTryOn = useCallback(async (backgroundTheme: string) => {
        if (!customerImage || !garmentImage) return;
        setIsLoading(true);
        setError(null);
        setStep(AppStep.PROCESSING);
        try {
            const results = await performVirtualTryOn(customerImage, garmentImage, backgroundTheme);
            setResultImages(results);
            setActiveResultIndex(0);
            setStep(AppStep.RESULT);
        } catch (e: unknown) {
            let errorMessage = "An unexpected error occurred during processing. Please try again.";
             if (e instanceof Error) {
                errorMessage = e.message; // Use the specific error from the service
            }
            setError(errorMessage);
            setStep(AppStep.ERROR);
        } finally {
            setIsLoading(false);
        }
    }, [customerImage, garmentImage]);

    const reset = () => {
        setCustomerImage(null);
        setGarmentImage(null);
        setResultImages([]);
        setActiveResultIndex(0);
        setError(null);
        setIsLoading(false);
        setStep(AppStep.SELECT_CUSTOMER_SOURCE);
    };

    const handleSaveImage = useCallback(() => {
        if (resultImages.length === 0) return;
        const activeImage = resultImages[activeResultIndex];
        const link = document.createElement('a');
        link.href = activeImage;
        link.download = `virtual-try-on-result-${activeResultIndex + 1}.jpeg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }, [resultImages, activeResultIndex]);
    
    const renderPreview = (
        image: string, 
        title: string, 
        onRetake: () => void, 
        onConfirm: () => void,
        confirmLabel: string
    ) => (
        <div className="w-full h-full flex flex-col p-4 pt-20 bg-gray-800">
            <h2 className="text-xl text-center font-semibold mb-4">{title}</h2>
            <div className="flex-grow flex items-center justify-center mb-4" style={{ minHeight: 0 }}>
                <img src={image} alt="Capture preview" className="max-w-full max-h-full object-contain rounded-lg shadow-lg" />
            </div>
            <div className="flex gap-4">
                <button onClick={onRetake} className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 px-4 rounded-xl transition-all duration-300 ease-in-out active:scale-95">Retake</button>
                <button onClick={onConfirm} className="flex-1 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold py-3 px-4 rounded-xl transition-all duration-300 ease-in-out active:scale-95 shadow-lg shadow-green-500/30 hover:shadow-xl">{confirmLabel}</button>
            </div>
        </div>
    );


    const renderContent = () => {
        switch (step) {
            case AppStep.SELECT_CUSTOMER_SOURCE:
                return (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 pt-20 bg-gray-800 text-center">
                        <h2 className="text-2xl font-semibold mb-8">Provide a Customer Photo</h2>
                        <div className="w-full max-w-xs space-y-4">
                            <button 
                                onClick={() => setStep(AppStep.CAPTURE_CUSTOMER)}
                                className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-3 text-lg transition-all duration-300 ease-in-out active:scale-95 shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 transform hover:-translate-y-1"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                Use Camera
                            </button>
                            <button 
                                onClick={handleCustomerUploadClick}
                                className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-3 text-lg transition-all duration-300 ease-in-out active:scale-95"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                                Upload from Device
                            </button>
                            <input 
                                type="file" 
                                ref={customerFileInputRef} 
                                onChange={handleCustomerUpload} 
                                className="hidden" 
                                accept="image/*" 
                            />
                        </div>
                    </div>
                );
            case AppStep.CAPTURE_CUSTOMER:
                return <CameraView 
                    onCapture={handleCustomerCapture} 
                    captureLabel="Capture Customer" 
                    guidelineText="Center yourself in the frame"
                    facingMode="user" 
                />;
            case AppStep.PREVIEW_CUSTOMER:
                 return customerImage && renderPreview(
                    customerImage, 
                    "Customer Photo", 
                    () => setStep(AppStep.SELECT_CUSTOMER_SOURCE), 
                    () => setStep(AppStep.SELECT_GARMENT_SOURCE),
                    "Confirm & Add Garment"
                );
            case AppStep.SELECT_GARMENT_SOURCE:
                return (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 pt-20 bg-gray-800 text-center">
                        <h2 className="text-2xl font-semibold mb-8">Provide a Garment</h2>
                        <div className="w-full max-w-xs space-y-4">
                             <button 
                                onClick={() => setStep(AppStep.CAPTURE_GARMENT)}
                                className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-3 text-lg transition-all duration-300 ease-in-out active:scale-95 shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 transform hover:-translate-y-1"
                             >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                Use Camera
                             </button>
                             <button 
                                onClick={handleGarmentUploadClick}
                                className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-3 text-lg transition-all duration-300 ease-in-out active:scale-95"
                             >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                                Upload from Device
                             </button>
                             <input 
                                type="file" 
                                ref={garmentFileInputRef} 
                                onChange={handleGarmentUpload} 
                                className="hidden" 
                                accept="image/*" 
                             />
                        </div>
                         <button onClick={() => setStep(AppStep.PREVIEW_CUSTOMER)} className="mt-8 text-gray-400 hover:text-white transition">Back</button>
                    </div>
                );
            case AppStep.CAPTURE_GARMENT:
                return <CameraView 
                    onCapture={handleGarmentCapture} 
                    captureLabel="Capture Garment" 
                    guidelineText="Capture the clothing item"
                    facingMode="environment"
                />;
            case AppStep.PREVIEW_GARMENT:
                return (
                    <div className="w-full h-full flex flex-col p-4 pt-20 bg-gray-800">
                        <h2 className="text-xl text-center font-semibold mb-4 shrink-0">Ready to Try On?</h2>
                        <div className="flex-grow grid grid-cols-2 gap-4 mb-4 overflow-hidden">
                           <div className="relative bg-black/20 rounded-lg overflow-hidden flex items-center justify-center">
                               {customerImage && <img src={customerImage} alt="Customer" className="max-w-full max-h-full object-contain p-2" />}
                           </div>
                           <div className="relative bg-black/20 rounded-lg overflow-hidden flex items-center justify-center">
                               {garmentImage && <img src={garmentImage} alt="Garment" className="max-w-full max-h-full object-contain p-2" />}
                           </div>
                        </div>
                        <div className="flex gap-4 shrink-0">
                           <button onClick={() => {
                                setError(null);
                                setStep(AppStep.SELECT_GARMENT_SOURCE);
                               }} className="flex-1 bg-gray-700 hover:bg-gray-600 font-bold py-3 rounded-xl transition-all duration-300 ease-in-out active:scale-95">Change Garment</button>
                           <button onClick={() => setStep(AppStep.SELECT_BACKGROUND)} disabled={isLoading} className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold py-4 px-4 rounded-xl text-lg transition-all duration-300 ease-in-out active:scale-95 shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 transform hover:-translate-y-1 disabled:opacity-50">
                                Next
                           </button>
                        </div>
                    </div>
                );
            case AppStep.SELECT_BACKGROUND:
                const backgroundOptions = [
                    { name: 'Festive / Puja', theme: 'A vibrant, festive background suitable for a Puja or Indian celebration, with decorative lights and floral arrangements.' },
                    { name: 'Mountain Vacation', theme: 'A scenic mountain landscape with a clear sky, pine trees, and a majestic peak in the distance.' },
                    { name: 'Beach Vacation', theme: 'A beautiful tropical beach with white sand, turquoise water, and palm trees under a sunny sky.' },
                    { name: 'Casual Outing', theme: 'A modern, stylish city cafe with a blurred, warm interior or an urban park setting with a clean path.' },
                ];
                return (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 pt-20 bg-gray-800 text-center">
                        <h2 className="text-2xl font-semibold mb-8">Choose a Setting</h2>
                        <div className="w-full max-w-sm space-y-4">
                            {backgroundOptions.map(option => (
                                <button
                                    key={option.name}
                                    onClick={() => handleTryOn(option.theme)}
                                    disabled={isLoading}
                                    className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 px-4 rounded-xl text-lg transition-all duration-300 ease-in-out active:scale-95 transform hover:-translate-y-0.5 disabled:opacity-50 disabled:transform-none"
                                >
                                    {option.name}
                                </button>
                            ))}
                        </div>
                        <button onClick={() => setStep(AppStep.PREVIEW_GARMENT)} className="mt-8 text-gray-400 hover:text-white transition">Back</button>
                    </div>
                );
            case AppStep.PROCESSING:
                const spinnerMessages = [
                    "Analyzing customer photo...",
                    "Isolating the garment...",
                    "Generating new backgrounds...",
                    "Compositing the new looks...",
                    "Finalizing the images..."
                ];
                return <div className="w-full h-full flex items-center justify-center"><Spinner messages={spinnerMessages} /></div>;
            case AppStep.ERROR:
                 return (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 pt-20 text-center bg-gray-800">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-red-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <h2 className="text-2xl font-bold text-red-400 mb-2">Processing Failed</h2>
                        <p className="text-gray-300 mb-8 max-w-sm">{error || "An unknown error occurred."}</p>
                        <div className="w-full max-w-xs space-y-4">
                            <button onClick={() => setStep(AppStep.SELECT_BACKGROUND)} disabled={isLoading} className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold py-3 px-4 rounded-xl text-lg transition-all duration-300 active:scale-95 shadow-lg shadow-blue-500/30">
                                Retry
                            </button>
                            <button onClick={reset} className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 px-4 rounded-xl transition-all duration-300 active:scale-95">
                                Start Over
                            </button>
                        </div>
                    </div>
                 );
            case AppStep.RESULT:
                return (
                    <div className="w-full h-full bg-black flex flex-col">
                        <div className="flex-grow flex items-center justify-center overflow-hidden p-4 relative">
                            {resultImages.length > 0 && (
                                <img
                                    src={resultImages[activeResultIndex]}
                                    alt={`Virtual try-on result ${activeResultIndex + 1}`}
                                    className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
                                />
                            )}
                             {resultImages.length > 1 && (
                                <>
                                    <button 
                                        onClick={() => setActiveResultIndex((i) => (i - 1 + resultImages.length) % resultImages.length)} 
                                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 text-white rounded-full p-2 transition-opacity active:scale-90"
                                        aria-label="Previous Image"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                                    </button>
                                    <button 
                                        onClick={() => setActiveResultIndex((i) => (i + 1) % resultImages.length)}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 text-white rounded-full p-2 transition-opacity active:scale-90"
                                        aria-label="Next Image"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                                    </button>
                                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
                                        {resultImages.map((_, index) => (
                                            <div key={index} className={`w-2.5 h-2.5 rounded-full transition-colors ${index === activeResultIndex ? 'bg-white' : 'bg-white/40'}`}></div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                        <div className="w-full p-4 bg-gradient-to-t from-black/80 to-transparent z-10 shrink-0">
                            <div className="flex gap-4 justify-center">
                                <button
                                    onClick={reset}
                                    className="flex-1 bg-gray-200 hover:bg-gray-100 text-gray-800 font-bold py-4 px-6 rounded-xl shadow-lg transition-all duration-300 ease-in-out active:scale-95 transform hover:-translate-y-1 flex items-center justify-center gap-2"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5m7 11v-5h-5M4 9a9 9 0 0115-5.19M20 15a9 9 0 01-15 5.19" /></svg>
                                    Start Over
                                </button>
                                <button
                                    onClick={handleSaveImage}
                                    className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold py-4 px-6 rounded-xl shadow-lg transition-all duration-300 ease-in-out active:scale-95 transform hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-500/40 flex items-center justify-center gap-2"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                                    Save Image
                                </button>
                            </div>
                        </div>
                    </div>
                );
            default:
                return null;
        }
    };

    return (
        <main className="h-screen w-screen bg-gray-900 text-white font-sans antialiased">
            <div className="relative w-full h-full max-w-lg mx-auto bg-black">
                {installPrompt && (
                    <div className="absolute top-20 left-4 right-4 bg-gray-800 border border-gray-700 p-3 rounded-xl shadow-lg z-50 flex items-center justify-between gap-3 animate-fade-in-down">
                        <p className="text-white text-sm font-medium">Add to your Home Screen for easy access!</p>
                        <div className="flex-shrink-0">
                            <button onClick={handleInstallClick} className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold py-2 px-4 rounded-lg text-sm transition-all duration-300 active:scale-95">Install</button>
                            <button onClick={() => setInstallPrompt(null)} className="ml-2 text-gray-400 hover:text-white text-2xl leading-none font-light" aria-label="Dismiss">&times;</button>
                        </div>
                        <style>{`
                            @keyframes fade-in-down {
                                0% { opacity: 0; transform: translateY(-10px); }
                                100% { opacity: 1; transform: translateY(0); }
                            }
                            .animate-fade-in-down { animation: fade-in-down 0.3s ease-out; }
                        `}</style>
                    </div>
                )}
                {step !== AppStep.RESULT && step !== AppStep.ERROR && <Header />}
                {renderContent()}
            </div>
        </main>
    );
};

export default App;