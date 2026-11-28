namespace Vellora.Core.Domain;

/// <summary>
/// Uygulama iş kuralları ve veri doğrulama hataları için temel özel istisna sınıfı (Kalıtım + İstisna Yönetimi).
/// </summary>
public class VelloraException : Exception
{
    public VelloraException(string message) : base(message) { }
    public VelloraException(string message, Exception inner) : base(message, inner) { }
}

public sealed class ValidationException : VelloraException
{
    public ValidationException(string message) : base(message) { }
}

public sealed class ConflictException : VelloraException
{
    public ConflictException(string message) : base(message) { }
}

public sealed class NotFoundException : VelloraException
{
    public NotFoundException(string message) : base(message) { }
}
