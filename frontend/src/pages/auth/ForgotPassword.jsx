import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, Send } from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import { Button, InputField } from '../../components';
import { useAuth } from '../../hooks/useAuth';
import './ForcePasswordChange.css';

export function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const navigate = useNavigate();

  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [resultMessage, setResultMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const clean = usernameOrEmail.trim();
    if (!clean) {
      setFieldError('Username or email is required.');
      return;
    }
    if (clean.length < 2) {
      setFieldError('Enter at least 2 characters.');
      return;
    }

    setFieldError('');
    setSubmitError('');
    setResultMessage('');
    setLoading(true);

    try {
      const res = await forgotPassword({ usernameOrEmail: clean });
      setResultMessage(
        res?.message ||
          'If an active account matches the provided username or email, password reset instructions have been issued.'
      );
    } catch (err) {
      setSubmitError(
        err?.message || 'Unable to process password recovery request. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pm-force-pwd">
      <div className="pm-force-pwd__card">
        <div className="pm-force-pwd__brand">
          <img src={brandLogo} alt="Print Media" />
          <span>Billing Software for Print Media</span>
        </div>

        <div className="pm-force-pwd__banner">
          <Mail size={18} />
          <div>
            <h1>Forgot Password</h1>
            <p>
              Enter your registered username or email address to request a password reset token.
            </p>
          </div>
        </div>

        {resultMessage ? (
          <div className="pm-force-pwd__form">
            <div className="screen-login__modal-note" role="status">
              {resultMessage}
            </div>
            <Button
              variant="primary"
              size="lg"
              icon={KeyRound}
              fullWidth
              onClick={() =>
                navigate(`/reset-password?username=${encodeURIComponent(usernameOrEmail.trim())}`)
              }
            >
              Proceed to Reset Password
            </Button>
            <Link to="/login">
              <Button type="button" variant="ghost" size="md" icon={ArrowLeft} fullWidth>
                Back to Login
              </Button>
            </Link>
          </div>
        ) : (
          <form className="pm-force-pwd__form" onSubmit={handleSubmit} noValidate>
            <InputField
              label="Username or Email"
              name="usernameOrEmail"
              icon={Mail}
              value={usernameOrEmail}
              onChange={(e) => {
                setUsernameOrEmail(e.target.value);
                if (fieldError) setFieldError('');
                if (submitError) setSubmitError('');
              }}
              placeholder="Enter your username or email"
              autoComplete="username"
              error={fieldError}
              required
            />

            {submitError && (
              <div className="pm-force-pwd__error" role="alert">
                {submitError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              icon={Send}
              loading={loading}
              disabled={loading}
              fullWidth
            >
              {loading ? 'Submitting Request...' : 'Request Reset Instructions'}
            </Button>

            <Link to="/reset-password">
              <Button type="button" variant="outline" size="md" icon={KeyRound} fullWidth>
                Already have a reset token?
              </Button>
            </Link>

            <Link to="/login">
              <Button type="button" variant="ghost" size="md" icon={ArrowLeft} fullWidth>
                Back to Login
              </Button>
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}

export default ForgotPassword;
