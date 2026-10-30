import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { paiseToRupees, formatINR } from '../../core/money';
import { Copy, Check, ExternalLink, QrCode } from 'lucide-react';
import { Avatar } from '../common/Avatar';

interface UpiQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  debtorName: string;
  creditorName: string;
  creditorUpiId?: string;
  creditorAvatarColor?: string;
  creditorInitials?: string;
  amountPaise: number;
  tripName: string;
}

export const UpiQrModal: React.FC<UpiQrModalProps> = ({
  isOpen,
  onClose,
  debtorName,
  creditorName,
  creditorUpiId = 'tripkhata@upi',
  creditorAvatarColor,
  creditorInitials,
  amountPaise,
  tripName,
}) => {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const amountRupees = paiseToRupees(amountPaise);
  const note = `${tripName} settlement: ${debtorName} to ${creditorName}`;
  const upiUrl = `upi://pay?pa=${encodeURIComponent(
    creditorUpiId
  )}&pn=${encodeURIComponent(creditorName)}&am=${amountRupees}&cu=INR&tn=${encodeURIComponent(
    note
  )}`;

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(
    upiUrl
  )}`;

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(creditorUpiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(upiUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Instant UPI Settlement ⚡"
      subtitle={`Pay ${creditorName} directly via any UPI App`}
      maxWidth="md"
    >
      <div className="flex flex-col items-center text-center space-y-4">
        {/* Creditor Card */}
        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl w-full border border-slate-200/80 dark:border-slate-700/60">
          <Avatar
            name={creditorName}
            avatarColor={creditorAvatarColor}
            initials={creditorInitials}
            size="lg"
          />
          <div className="text-left flex-1 min-w-0">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Paying to
            </div>
            <div className="font-bold text-slate-900 dark:text-white truncate">
              {creditorName}
            </div>
            <div className="text-xs text-teal-600 dark:text-teal-400 font-mono flex items-center gap-1">
              <span>{creditorUpiId}</span>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="hover:opacity-75 transition-opacity"
                title="Copy UPI ID"
              >
                {copiedUpi ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500 inline" />
                ) : (
                  <Copy className="w-3.5 h-3.5 inline text-slate-400" />
                )}
              </button>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400 font-medium">Amount</div>
            <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
              {formatINR(amountPaise)}
            </div>
          </div>
        </div>

        {/* QR Code Container */}
        <div className="p-4 bg-white rounded-2xl shadow-ledger-md border border-slate-200 dark:border-slate-700 inline-block">
          <img
            src={qrImageUrl}
            alt="UPI QR Code"
            className="w-48 h-48 mx-auto object-contain rounded-lg"
          />
          <div className="flex items-center justify-center gap-1.5 mt-2 text-[11px] font-medium text-slate-500">
            <QrCode className="w-3.5 h-3.5 text-teal-600" />
            <span>Scan with GPay, PhonePe, Paytm, or BHIM</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="w-full space-y-2 pt-2">
          <a
            href={upiUrl}
            className="w-full py-2.5 px-4 bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open in UPI App (Mobile Only)</span>
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full py-2 px-3 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center justify-center gap-1.5"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>UPI Intent copied to clipboard</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy UPI Intent link</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
};
